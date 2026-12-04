import { validateSettings, connect, begin, finish } from './oidc.mjs';
import * as oidc from 'openid-client';
import { renderApp } from './ui.mjs';
import './style.css';
const transactionKey = 'cloudgate-sample-transaction';
const root = document.getElementById('app');
let login;
let config;
let settings;
let busy = false;
function render(state) {
  busy = ['loading', 'redirecting', 'refreshing'].includes(state);
  const focused = document.activeElement?.id;
  root.innerHTML = renderApp({ state, account: login?.account, user: login?.user, retry: Boolean(config) });
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}
function failure() { login = undefined; render('error'); }
render('loading');
root.addEventListener('click', async event => {
  const action = event.target.closest('button')?.id;
  if (!action || busy) return;
  try {
    if (action === 'login' && config) {
      render('redirecting');
      const { transaction, url } = await begin(config, settings);
      sessionStorage.setItem(transactionKey, JSON.stringify(transaction));
      location.assign(url.href);
    } else if (action === 'validate' && config) {
      render('refreshing');
      if (!login || login.expiresAt <= Date.now()) throw new Error('Expired');
      login.user = await oidc.fetchUserInfo(config, login.tokens.access_token, login.account.subject);
      render('validated');
    } else if (action === 'logout') {
      login = undefined;
      sessionStorage.removeItem(transactionKey);
      render('signedout');
    }
  } catch { failure(); }
});
try {
  if (!import.meta.env.VITE_OIDC_CLIENT_ID || import.meta.env.VITE_OIDC_CLIENT_ID.endsWith('-REPLACE')) {
    render('setup');
  } else {
    settings = validateSettings(import.meta.env.VITE_OIDC_ISSUER, import.meta.env.VITE_OIDC_CLIENT_ID, import.meta.env.VITE_CALLBACK_URL);
    if (new URL(settings.callback).origin !== location.origin) throw new Error('Callback origin mismatch.');
    const callbackUrl = new URL(location.href);
    const returning = location.pathname === '/callback';
    let transaction;
    if (returning) {
      const saved = sessionStorage.getItem(transactionKey);
      sessionStorage.removeItem(transactionKey);
      history.replaceState(null, '', '/'); // Remove code/state even if discovery fails.
      transaction = saved ? JSON.parse(saved) : undefined;
    }
    config = await connect(settings);
    if (returning) {
      login = await finish(config, settings, transaction, callbackUrl);
      render('success');
    } else if (location.pathname === '/login') {
      history.replaceState(null, '', '/');
      render('redirecting');
      const { transaction, url } = await begin(config, settings);
      sessionStorage.setItem(transactionKey, JSON.stringify(transaction));
      location.assign(url.href);
    } else render('ready');
  }
} catch { failure(); }
