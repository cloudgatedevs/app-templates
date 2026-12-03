import { validateSettings, connect, begin, finish } from './oidc.mjs';
import * as oidc from 'openid-client';
import './style.css';
const $ = id => document.getElementById(id);
const transactionKey = 'cloudgate-sample-transaction';
let login;
function clear() { login = undefined; $('profile').textContent = ''; $('validate').disabled = $('logout').disabled = true; }
function failure() { clear(); $('status').textContent = 'Sign-in or validation failed. Check configuration and start again.'; }
try {
  if (!import.meta.env.VITE_OIDC_CLIENT_ID || import.meta.env.VITE_OIDC_CLIENT_ID.endsWith('-REPLACE')) {
    $('status').textContent = 'Setup required: configure the tenant issuer, public partner client ID and exact HTTPS callback in .env, then restart.';
  } else {
  const settings = validateSettings(import.meta.env.VITE_OIDC_ISSUER, import.meta.env.VITE_OIDC_CLIENT_ID, import.meta.env.VITE_CALLBACK_URL);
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
  const config = await connect(settings);
  $('login').disabled = false;
  $('login').onclick = async () => {
    try {
      const { transaction, url } = await begin(config, settings);
      sessionStorage.setItem(transactionKey, JSON.stringify(transaction));
      location.assign(url.href);
    } catch { failure(); }
  };
  $('validate').onclick = async () => {
    try {
      if (!login || login.expiresAt <= Date.now()) throw new Error('Expired');
      login.user = await oidc.fetchUserInfo(config, login.tokens.access_token, login.account.subject);
      $('profile').textContent = JSON.stringify({ account: login.account, user: login.user }, null, 2);
      $('status').textContent = 'UserInfo confirmed current access.';
    } catch { failure(); }
  };
  $('logout').onclick = () => { clear(); sessionStorage.removeItem(transactionKey); $('status').textContent = 'Signed out of this sample. Cloudgate’s login session is unchanged.'; };
  if (returning) {
    login = await finish(config, settings, transaction, callbackUrl);
    $('profile').textContent = JSON.stringify({ account: login.account, user: login.user }, null, 2);
    $('validate').disabled = $('logout').disabled = false;
    $('status').textContent = 'Signed in. Account identity is the issuer + subject pair.';
  } else $('status').textContent = 'Ready to sign in.';

  }
} catch { failure(); }
