// The two starters keep a standalone copy of this presentation layer.
// Only account and UserInfo claims belong here; never pass tokens or credentials.
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = name => `<img class="icon" src="/icons/${name}.svg" alt="" width="20" height="20">`;
const states = {
  loading: ['Connecting', 'Welcome back.', 'Preparing your Cloudgate connection.'],
  setup: ['Setup required', 'Make it your own.', 'Connect your Cloudgate tenant to enable sign-in.'],
  ready: ['Ready to connect', 'Welcome back.', 'Use your Cloudgate account to continue to this application.'],
  redirecting: ['Connecting', 'Taking you to Cloudgate.', 'Continue securely on the Cloudgate sign-in page.'],
  success: ['Connected', 'You’re all set.', 'Your Cloudgate account is connected to this application.'],
  refreshing: ['Checking access', 'One moment.', 'Confirming your account with Cloudgate.'],
  signedout: ['Signed out', 'See you next time.', 'You’re signed out of this app. Your Cloudgate login session is unchanged.'],
  error: ['Connection issue', 'Let’s try that again.', 'Sign-in or validation failed. Check your configuration, then start again.'],
  inactive: ['Session ended', 'Sign in again.', 'Your access is no longer active. This app’s session has been cleared.'],
  validated: ['Access confirmed', 'You’re all set.', 'Cloudgate confirmed your current access.'],
};

export function renderApp({ kind = 'public', state = 'loading', user, account, csrf = '', retry = true } = {}) {
  const server = kind === 'server';
  const [badge, title, description] = states[state] || states.error;
  const busy = ['loading', 'redirecting', 'refreshing'].includes(state);
  const connected = Boolean(user && account);
  const label = server ? 'Server application' : 'Public application';
  const name = user?.name || [user?.given_name, user?.family_name].filter(Boolean).join(' ') || 'Cloudgate account';
  const button = (id, text, image, variant = 'secondary') => server
    ? `<form method="post" action="/${id}"><input type="hidden" name="csrf" value="${escape(csrf)}"><button class="button ${variant}" type="submit">${icon(image)}${text}</button></form>`
    : `<button id="${id}" class="button ${variant}" type="button" ${busy ? 'disabled' : ''}>${icon(image)}${text}</button>`;
  const loginDisabled = busy || state === 'setup' || !retry;
  const signIn = server && !loginDisabled
    ? `<a class="button primary" href="/login">Continue with Cloudgate ${icon('arrow-right')}</a>`
    : `<button id="login" class="button primary" type="button" ${loginDisabled ? 'disabled' : ''}>${busy ? 'Connecting…' : 'Continue with Cloudgate'}${icon('arrow-right')}</button>`;
  return `<header class="site-header"><a class="brand" href="/" aria-label="Cloudgate home"><img src="/cloudgate.svg" width="24" height="32" alt=""><span>cloudgate</span></a><span class="app-type">${icon(server ? 'hard-drives' : 'browser')}${label}</span></header>
  <main id="main" class="auth-layout">
    <section class="intro" aria-labelledby="intro-title"><p class="eyebrow">CLOUDGATE SINGLE SIGN-ON</p><h1 id="intro-title">One account.<br>A simpler way in.</h1><p class="intro-copy">A familiar sign-in. A connected experience.<br class="desktop-break"> Built around your Cloudgate account.</p>
      <div class="features"><div class="feature">${icon('user-circle')}<div><h2>Your account, connected.</h2><p>Continue with the account you already use.</p></div></div><div class="feature">${icon('shield-check')}<div><h2>Sign in with confidence.</h2><p>Cloudgate handles your login and verification.</p></div></div><div class="feature">${icon(server ? 'hard-drives' : 'browser')}<div><h2>${server ? 'A session on your server.' : 'Made for the browser.'}</h2><p>${server ? 'Tokens stay on the server. Your browser gets a secure session.' : 'A lightweight connection with no client secret.'}</p></div></div></div>
    </section>
    <section class="auth-card" aria-labelledby="card-title" aria-busy="${busy}"><div class="card-top"><span class="eyebrow">${label}</span><span class="status-badge ${['error','inactive'].includes(state) ? 'warning' : connected ? 'connected' : ''}">${escape(badge)}</span></div>
      <div class="card-heading"><h2 id="card-title">${title}</h2><p id="status" role="status" aria-live="polite">${description}</p></div>
      ${connected ? `<div class="account-summary"><div class="account-avatar">${icon('user-circle')}</div><div><h3>${escape(name)}</h3><p>${escape(user.email || 'Cloudgate member')}</p></div></div><dl class="session-facts"><div><dt>Account status</dt><dd>Signed in</dd></div><div><dt>Session</dt><dd>${server ? 'Server managed' : 'This browser tab'}</dd></div></dl><div class="account-actions">${button('validate', server ? 'Validate current access' : 'Refresh user information', 'arrows-clockwise')}${button('logout', 'Sign out of app', 'sign-out', 'quiet')}</div>` : `<div class="sign-in-action">${signIn}<p class="action-note">${state === 'setup' ? 'Sign-in becomes available after setup.' : 'You’ll continue on Cloudgate to sign in.'}</p></div>`}
      ${state === 'setup' || (state === 'error' && !retry) ? `<details class="disclosure setup-guide"><summary>Connect this template${icon('caret-down')}</summary><div class="disclosure-body"><ol><li>Enable SSO for your tenant in Cloudgate.</li><li>Create a ${server ? 'Server' : 'Public'} application partner and register its exact HTTPS callback.</li><li>Configure <code>.env</code> using <code>.env.example</code>, then restart the app.</li></ol><p>${server ? 'Keep your client secret on the server.' : 'Public applications never use a client secret.'} Full setup steps are in this template’s README.</p></div></details>` : ''}
      ${connected ? `<details class="disclosure"><summary>Connection details${icon('caret-down')}</summary><div class="disclosure-body"><dl class="identity"><div><dt>Issuer</dt><dd>${escape(account.issuer)}</dd></div><div><dt>Subject</dt><dd>${escape(account.subject)}</dd></div></dl><p>Account identity is the issuer + subject pair.</p><pre id="profile">${escape(JSON.stringify({ account, user }, null, 2))}</pre></div></details>` : ''}
      <div class="card-footer">${icon('lock-simple')}<span>${server ? 'Tokens and credentials stay on the server.' : 'Tokens stay in memory and clear on reload.'}</span></div>
    </section>
  </main><footer class="site-footer"><span>Connected by Cloudgate</span><span>OpenID Connect <span aria-hidden="true">·</span> Authorization code + PKCE</span></footer>`;
}

export function renderDocument(options) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>Cloudgate · Server application</title><link rel="icon" type="image/png" sizes="32x32" href="/favicon.png"><link rel="stylesheet" href="/styles.css"></head><body><a class="skip-link" href="#main">Skip to content</a>${renderApp({ ...options, kind: 'server' })}</body></html>`;
}
