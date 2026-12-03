import express from 'express';
import session from 'express-session';
import https from 'node:https';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import * as oidc from 'openid-client';
import { validateSettings, connect, begin, finish } from './oidc.mjs';

const env = process.env;
const configured = Boolean(env.OIDC_CLIENT_ID && !env.OIDC_CLIENT_ID.endsWith('-REPLACE') && env.OIDC_CLIENT_SECRET && env.OIDC_CLIENT_SECRET !== 'REPLACE');
if (configured && (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32 || env.SESSION_SECRET.startsWith('REPLACE')))
  throw new Error('Configure a random SESSION_SECRET of at least 32 characters.');
const origin = env.APP_ORIGIN ? new URL(env.APP_ORIGIN).origin : '';
const settings = configured ? validateSettings(env.OIDC_ISSUER, env.OIDC_CLIENT_ID, origin + '/callback') : undefined;
const config = configured ? await connect(settings, env.OIDC_CLIENT_SECRET) : undefined;
const app = express();
app.disable('x-powered-by');
// Enable only behind a trusted proxy that overwrites forwarding headers.
if (env.TRUST_PROXY_HOPS) {
  const hops = Number(env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(hops) || hops < 1) throw new Error('TRUST_PROXY_HOPS must be a positive integer.');
  app.set('trust proxy', hops);
}
app.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" });
  next();
});
// Demonstration-only memory store; replace with a shared production session store.
app.use(session({ name: '__Host-sample', secret: env.SESSION_SECRET || randomBytes(32).toString('hex'), resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 5 * 60_000 } }));
app.use(express.urlencoded({ extended: false, limit: '2kb' }));
const save = req => new Promise((resolve, reject) => req.session.save(e => e ? reject(e) : resolve()));
const regenerate = req => new Promise((resolve, reject) => req.session.regenerate(e => e ? reject(e) : resolve()));
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const page = body => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cloudgate server sample</title><style>body{font:16px system-ui;max-width:760px;margin:48px auto;padding:20px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f5fa;padding:20px}button,a{margin:8px 8px 8px 0}</style><h1>Server application sample</h1><p>Authorization code + PKCE. Tokens and the client secret stay on this server.</p>${body}`;
app.get('/', (req, res) => {
  if (!config) return res.send(page('<p>Setup required: configure this tenant’s server partner client ID and secret in .env, then restart.</p><button disabled>Sign in with Cloudgate</button>'));
  req.session.csrf ??= randomBytes(32).toString('hex');
  const login = req.session.login;
  if (login && login.expiresAt <= Date.now()) delete req.session.login;
  res.send(page(req.session.login
    ? `<pre>${escape(JSON.stringify({ account: login.account, user: login.user }, null, 2))}</pre><form method="post" action="/validate"><input type="hidden" name="csrf" value="${req.session.csrf}"><button>Validate current access</button></form><form method="post" action="/logout"><input type="hidden" name="csrf" value="${req.session.csrf}"><button>Sign out of sample</button></form>`
    : '<a href="/login">Sign in with Cloudgate</a>'));
});
app.use((req, res, next) => config ? next() : res.status(503).send(page('<p>Partner credentials are required before sign-in is available.</p><a href="/">Back</a>')));
app.get('/login', async (req, res) => {
  const { transaction, url } = await begin(config, settings);
  req.session.transaction = transaction;
  await save(req);
  res.redirect(url.href);
});
app.get('/callback', async (req, res) => {
  const transaction = req.session.transaction;
  delete req.session.transaction;
  await save(req); // Consume before attempting the exchange.
  const login = await finish(config, settings, transaction, origin + req.originalUrl);
  await regenerate(req); // Prevent session fixation.
  req.session.login = login;
  await save(req);
  res.redirect('/'); // Never display codes or tokens.
});
function csrf(req, res, next) {
  const a = Buffer.from(req.body.csrf ?? ''); const b = Buffer.from(req.session.csrf ?? '');
  if (req.headers.origin !== origin || !b.length || a.length !== b.length || !timingSafeEqual(a, b)) return res.sendStatus(403);
  next();
}
app.post('/validate', csrf, async (req, res) => {
  const login = req.session.login;
  if (!login || login.expiresAt <= Date.now()) return res.redirect('/');
  const result = await oidc.tokenIntrospection(config, login.tokens.access_token);
  if (!result.active) { delete req.session.login; await save(req); }
  res.send(page(`<p>Current token is ${result.active ? 'active' : 'inactive; sample session cleared'}.</p><a href="/">Back</a>`));
});
app.post('/logout', csrf, (req, res, next) => req.session.destroy(error => {
  if (error) return next(error);
  res.clearCookie('__Host-sample', { secure: true, httpOnly: true, sameSite: 'lax', path: '/' }); res.redirect('/');
}));
app.use((error, req, res, next) => {
  // Avoid logging OAuth response bodies, codes, secrets, or tokens.
  res.status(400).send(page('<p>Request failed. Check the tenant/client configuration or start sign-in again.</p><a href="/">Back</a>'));
});
const hasTls = Boolean(env.TLS_CERT && env.TLS_KEY);
if (configured && !hasTls && !env.TRUST_PROXY_HOPS)
  throw new Error('Configure TLS_CERT/TLS_KEY or a trusted HTTPS reverse proxy before enabling sign-in.');
const server = hasTls
  ? https.createServer({ cert: readFileSync(env.TLS_CERT), key: readFileSync(env.TLS_KEY) }, app)
  : http.createServer(app);
server.listen(Number(env.PORT || 3000), env.HOST || '0.0.0.0', () =>
  console.log(configured ? `Server sample: ${origin}` : 'Server sample running on port ' + (env.PORT || 3000) + '; configure .env to enable sign-in.'));
