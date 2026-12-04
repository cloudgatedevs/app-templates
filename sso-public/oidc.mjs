import * as oidc from 'openid-client';

export function validateSettings(issuer, clientId, callback) {
  const authority = new URL(issuer);
  const redirect = new URL(callback);
  if (authority.protocol !== 'https:' || !/^\/idp-oidc\/(?:[1-9]\d*|by-name\/[A-Za-z0-9][A-Za-z0-9_-]*)$/.test(authority.pathname) || authority.search || authority.hash || authority.username || authority.password)
    throw new Error('Use https://API/idp-oidc/by-name/TENANCY_NAME or the numeric tenant issuer (no trailing slash).');
  const tenant = authority.pathname.split('/').at(-1);
  // New IDs contain the tenancy name at creation; legacy IDs contain its number.
  // Ownership is enforced by Cloudgate's stored client policy, not this label.
  if (typeof clientId !== 'string' || !clientId.startsWith('idp-') || clientId.trim() !== clientId)
    throw new Error('Use the Client ID from Cloudgate SSO Setup.');
  const legacyTenant = /^idp-([1-9]\d*)-/.exec(clientId)?.[1];
  if (legacyTenant && !authority.pathname.includes('/by-name/') && legacyTenant !== tenant)
    throw new Error('Client ID must belong to the configured tenant.');
  if (redirect.protocol !== 'https:' || redirect.username || redirect.password || redirect.search || redirect.hash || redirect.pathname !== '/callback')
    throw new Error('Register an exact HTTPS callback ending in /callback.');
  return { issuer: authority.href, clientId, callback: redirect.href };
}

export async function resolveIssuer(settings, fetchDocument = fetch) {
  const configured = new URL(settings.issuer);
  if (!configured.pathname.includes('/by-name/')) return settings.issuer;
  const response = await fetchDocument(configured.href + '/.well-known/openid-configuration', {
    redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('Tenancy name was not found or SSO is disabled.');
  const document = await response.json();
  const canonical = new URL(document.issuer);
  if (canonical.origin !== configured.origin || canonical.pathname.includes('/by-name/'))
    throw new Error('Name discovery returned an unexpected issuer.');
  return validateSettings(canonical.href, settings.clientId, settings.callback).issuer;
}

export async function connect(settings, secret) {
  // Resolve the friendly name first, then perform standard discovery with exact issuer checks.
  settings.issuer = await resolveIssuer(settings);
  const config = await oidc.discovery(new URL(settings.issuer), settings.clientId,
    { id_token_signed_response_alg: 'RS256' }, secret ? oidc.ClientSecretBasic(secret) : oidc.None());
  // Verify the ID token signature against discovery/JWKS as well as protocol claims.
  oidc.enableNonRepudiationChecks(config);
  return config;
}

export async function begin(config, settings) {
  const transaction = { verifier: oidc.randomPKCECodeVerifier(), state: oidc.randomState(), nonce: oidc.randomNonce(),
    created: Date.now(), issuer: settings.issuer, clientId: settings.clientId, callback: settings.callback };
  const url = oidc.buildAuthorizationUrl(config, { redirect_uri: settings.callback, scope: 'openid email profile',
    state: transaction.state, nonce: transaction.nonce, code_challenge_method: 'S256',
    code_challenge: await oidc.calculatePKCECodeChallenge(transaction.verifier) });
  return { transaction, url };
}

export async function finish(config, settings, transaction, callbackUrl) {
  const url = new URL(callbackUrl);
  if (!transaction || transaction.issuer !== settings.issuer || transaction.clientId !== settings.clientId ||
      transaction.callback !== settings.callback || !Number.isFinite(transaction.created) ||
      !transaction.state || !transaction.nonce || !transaction.verifier || Date.now() - transaction.created > 5 * 60_000 ||
      transaction.created > Date.now() || url.origin + url.pathname !== settings.callback)
    throw new Error('Login expired or belongs to a different tenant/client. Start again.');
  const tokens = await oidc.authorizationCodeGrant(config, url, { expectedState: transaction.state,
    expectedNonce: transaction.nonce, pkceCodeVerifier: transaction.verifier, idTokenExpected: true });
  const claims = tokens.claims();
  const user = await oidc.fetchUserInfo(config, tokens.access_token, claims.sub);
  return { tokens, user, account: { issuer: claims.iss, subject: claims.sub },
    expiresAt: Math.min(claims.exp * 1000, Date.now() + (tokens.expires_in ?? 300) * 1000) };
}
