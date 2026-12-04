import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import * as oidc from 'openid-client';
import { validateSettings, resolveIssuer, begin, finish } from '../oidc.mjs';
const settings = validateSettings('https://issuer.example/idp-oidc/42', 'idp-42-example', 'https://localhost:5443/callback');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256', use: 'sig' };
const json = data => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
async function fixture(confidential = false, changes = {}) {
  const config = new oidc.Configuration({ issuer: settings.issuer,
    authorization_endpoint: settings.issuer + '/authorize', token_endpoint: settings.issuer + '/token',
    userinfo_endpoint: settings.issuer + '/userinfo', jwks_uri: settings.issuer + '/jwks',
    authorization_response_iss_parameter_supported: true }, settings.clientId,
    { id_token_signed_response_alg: 'RS256' }, confidential ? oidc.ClientSecretBasic('sample-secret') : oidc.None());
  oidc.enableNonRepudiationChecks(config);
  const { transaction, url } = await begin(config, settings);
  let exchanges = 0;
  config[oidc.customFetch] = async (input, options) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/jwks')) return json({ keys: [jwk] });
    if (url.pathname.endsWith('/userinfo')) return json({ sub: changes.userSub ?? 'user-1', email: 'user@example.test' });
    assert.ok(url.pathname.endsWith('/token'));
    exchanges++;
    const body = new URLSearchParams(options.body);
    assert.equal(body.get('code_verifier'), transaction.verifier);
    assert.equal(body.get('redirect_uri'), settings.callback);
    const authorization = new Headers(options.headers).get('authorization');
    if (confidential) assert.deepEqual(Buffer.from(authorization.slice(6), 'base64').toString().split(':').map(decodeURIComponent), [settings.clientId, 'sample-secret']);
    else { assert.equal(authorization, null); assert.equal(body.get('client_id'), settings.clientId); assert.equal(body.get('client_secret'), null); }
    const payload = { iss: settings.issuer, sub: 'user-1', aud: settings.clientId,
      iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+300,
      nonce: transaction.nonce, ...changes.claims };
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = encode({ alg: 'RS256', kid: 'test' }) + '.' + encode(payload);
    const signature = sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url');
    return json({ access_token: 'opaque-access', token_type: 'Bearer', expires_in: 300,
      id_token: unsigned + '.' + (changes.badSignature ? 'A'.repeat(signature.length) : signature) });
  };
  const callback = new URL(settings.callback);
  callback.search = new URLSearchParams({ code: 'one-time-code', state: transaction.state, iss: settings.issuer });
  return { config, transaction, url, callback, exchanges: () => exchanges };
}
test('configuration rejects other tenants, HTTP and ambiguous callback/issuer URLs', () => {
  for (const args of [ ['https://issuer.example/idp-oidc/43', settings.clientId, settings.callback],
    [settings.issuer+'/', settings.clientId, settings.callback],
    [settings.issuer, settings.clientId, 'http://localhost/callback'],
    [settings.issuer, settings.clientId, settings.callback+'?extra=1'] ]) assert.throws(() => validateSettings(...args));
});
for (const confidential of [false, true]) test(`${confidential ? 'Server' : 'Public'} exchanges code with PKCE and validates signed identity and UserInfo`, async () => {
  const f = await fixture(confidential);
  assert.equal(f.url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(f.url.searchParams.get('code_challenge'), await oidc.calculatePKCECodeChallenge(f.transaction.verifier));
  assert.equal(f.url.searchParams.get('response_type'), 'code');
  const result = await finish(f.config, settings, f.transaction, f.callback);
  assert.deepEqual(result.account, { issuer: settings.issuer, subject: 'user-1' });
  assert.equal(result.user.email, 'user@example.test');
});
for (const [name, changes] of Object.entries({ nonce: { claims: { nonce: 'wrong' } }, issuer: { claims: { iss: 'https://other.example' } },
  audience: { claims: { aud: 'other-client' } }, expiry: { claims: { exp: 1 } }, signature: { badSignature: true }, subject: { userSub: 'other-user' } }))
  test(`rejects invalid ${name}`, async () => {
    const f = await fixture(false, changes);
    await assert.rejects(finish(f.config, settings, f.transaction, f.callback));
  });
test('rejects state mismatch before exchanging the code', async () => {
  const f = await fixture(); f.callback.searchParams.set('state', 'wrong');
  await assert.rejects(finish(f.config, settings, f.transaction, f.callback)); assert.equal(f.exchanges(), 0);
});
test('rejects missing, stale, incomplete and cross-tenant transactions before exchanging', async () => {
  const f = await fixture();
  for (const transaction of [undefined, { ...f.transaction, created: Date.now()-301000 },
    { ...f.transaction, issuer: 'https://issuer.example/idp-oidc/43' }, { ...f.transaction, nonce: '' },
    { ...f.transaction, created: undefined }]) await assert.rejects(finish(f.config, settings, transaction, f.callback));
  assert.equal(f.exchanges(), 0);
});

test('tenancy name resolves to the canonical issuer for the registered client', async () => {
  const named = validateSettings('https://issuer.example/idp-oidc/by-name/lakehouse', settings.clientId, settings.callback);
  const issuer = await resolveIssuer(named, async (url, options) => {
    assert.equal(url, named.issuer + '/.well-known/openid-configuration');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    return json({ issuer: settings.issuer });
  });
  assert.equal(issuer, settings.issuer);
});
test('name resolution rejects another tenant, origin, alias issuer or disabled tenant', async () => {
  const named = validateSettings('https://issuer.example/idp-oidc/by-name/lakehouse', settings.clientId, settings.callback);
  for (const issuer of ['https://issuer.example/idp-oidc/43', 'https://evil.example/idp-oidc/42', named.issuer])
    await assert.rejects(resolveIssuer(named, async () => json({ issuer })));
  await assert.rejects(resolveIssuer(named, async () => new Response(null, { status: 404 })));
});

test('tenancy-name client IDs work with numeric and name-based discovery, including after a rename', async () => {
  const clientId = 'idp-lakehouse-aabbcc';
  assert.equal(validateSettings(settings.issuer, clientId, settings.callback).clientId, clientId);
  for (const name of ['lakehouse', 'renamed-tenant']) {
    const named = validateSettings('https://issuer.example/idp-oidc/by-name/' + name, clientId, settings.callback);
    assert.equal(await resolveIssuer(named, async () => json({ issuer: settings.issuer })), settings.issuer);
  }
  const named = validateSettings('https://issuer.example/idp-oidc/by-name/lakehouse', clientId, settings.callback);
  await assert.rejects(resolveIssuer(named, async () => json({ issuer: 'https://evil.example/idp-oidc/42' })));
});
