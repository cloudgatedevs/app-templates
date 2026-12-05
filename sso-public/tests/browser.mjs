import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { chromium } from 'playwright';

// A fully simulated HTTPS provider. No real tenant, credentials or browser profile.
const origin = 'https://public.example.test', issuer = 'https://issuer.example.test/idp-oidc/lakehouse';
const clientId = 'idp-42-ui-test', callback = origin + '/callback';
const testRoot = await mkdtemp(join(tmpdir(), 'cloudgate-sso-ui-'));
const testBuild = { outDir: join(testRoot, 'dist') };
const values = { VITE_OIDC_ISSUER: issuer, VITE_OIDC_CLIENT_ID: clientId, VITE_CALLBACK_URL: callback };
for (const [key, value] of Object.entries(values)) process.env[key] = value;
await build({ envDir: testRoot, build: testBuild, logLevel: 'warn' });
for (const key of Object.keys(values)) delete process.env[key];
const server = await preview({ configFile: false, envDir: testRoot, build: testBuild, preview: { host: '127.0.0.1', port: 33142, strictPort: true } });
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'ui-test', alg: 'RS256', use: 'sig' };
  let authorization, badNonce = false, userInfoFails = false, name = 'Avery Morgan';
  await context.route(origin + '/**', async route => {
    const url = new URL(route.request().url());
    const response = await fetch('http://127.0.0.1:33142' + url.pathname);
    await route.fulfill({ status: response.status, contentType: response.headers.get('content-type'), body: Buffer.from(await response.arrayBuffer()) });
  });
  await context.route('https://issuer.example.test/**', async route => {
    const url = new URL(route.request().url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization,content-type' }, body: JSON.stringify(body) });
    if (url.pathname.includes('.well-known')) return json({ issuer, authorization_endpoint: issuer + '/authorize', token_endpoint: issuer + '/token', userinfo_endpoint: issuer + '/userinfo', jwks_uri: issuer + '/jwks', response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'] });
    if (url.pathname.endsWith('/authorize')) {
      authorization = url;
      assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
      return route.fulfill({ contentType: 'text/html', body: '<h1>Simulated Cloudgate sign-in</h1>' });
    }
    if (url.pathname.endsWith('/jwks')) return json({ keys: [jwk] });
    if (url.pathname.endsWith('/userinfo')) return json(userInfoFails ? { error: 'invalid_token' } : { sub: 'user-1', name, email: 'avery@example.test' }, userInfoFails ? 401 : 200);
    assert.ok(url.pathname.endsWith('/token'), url.pathname);
    const body = new URLSearchParams(route.request().postData());
    assert.equal(body.get('client_secret'), null);
    assert.ok(body.get('code_verifier'));
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const payload = { iss: issuer, sub: 'user-1', aud: clientId, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+300, nonce: badNonce ? 'invalid' : authorization.searchParams.get('nonce') };
    const unsigned = encode({ alg: 'RS256', kid: 'ui-test' }) + '.' + encode(payload);
    return json({ access_token: 'SECRET-TEST-TOKEN', token_type: 'Bearer', expires_in: 300, id_token: unsigned + '.' + sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url') });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[1440,1000],[768,1000],[390,844],[320,740]]) {
    await page.setViewportSize({ width, height }); await page.goto(origin);
    await page.getByText('Ready to connect', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Continue with Cloudgate' }).isEnabled(), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.locator('.auth-card').evaluate(node => getComputedStyle(node).animationName), 'none');
  }
  async function signIn() {
    await page.getByRole('button', { name: 'Continue with Cloudgate' }).click();
    await page.getByRole('heading', { name: 'Simulated Cloudgate sign-in' }).waitFor();
    await page.goto(callback + '?' + new URLSearchParams({ code: 'one-time-code', state: authorization.searchParams.get('state'), iss: issuer }));
  }
  await signIn();
  await page.getByText('Connected', { exact: true }).waitFor();
  assert.equal(page.url(), origin + '/');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cloudgate-sample-transaction')), null);
  await page.getByRole('heading', { name: 'Avery Morgan' }).waitFor();
  await page.getByText('Connection details', { exact: true }).click();
  assert.doesNotMatch(await page.locator('#profile').textContent(), /SECRET-TEST-TOKEN/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(testRoot, 'signed-in-mobile.png'), fullPage: true });
  name = 'Avery Updated';
  await page.getByRole('button', { name: 'Refresh user information' }).click();
  await page.getByText('Access confirmed', { exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Avery Updated' }).waitFor();
  await page.getByRole('button', { name: 'Sign out of app' }).click();
  await page.getByText('Signed out', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-summary').count(), 0);
  badNonce = true; await signIn();
  await page.getByText('Connection issue', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-summary').count(), 0);
  badNonce = false; await signIn();
  await page.getByText('Connected', { exact: true }).waitFor();
  userInfoFails = true;
  await page.getByRole('button', { name: 'Refresh user information' }).click();
  await page.getByText('Connection issue', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-summary').count(), 0);
  await page.goto(origin + '/login');
  await page.getByRole('heading', { name: 'Simulated Cloudgate sign-in' }).waitFor();
  assert.equal(authorization.searchParams.get('client_id'), clientId);
  assert.ok(authorization.searchParams.get('state'));
  assert.deepEqual(errors, []);
  console.log('PASS public SSO: responsive UI, PKCE callback, signed identity, UserInfo refresh, local logout, nonce rejection and access failure recovery. Evidence: ' + testRoot);
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
