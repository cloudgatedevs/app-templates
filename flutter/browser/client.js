import { createCloudgatePlatform, createIdpClient, createNotificationsClient } from '@cloudgatedevs/cloudgate-app';
import { createWebPush } from './webPush.js';

const config = globalThis.cloudgateConfig || {};
const configured = [config.idpBaseUrl, config.apiUrl, config.tenancyName].every(value =>
  typeof value === 'string' && value.trim() && !value.includes('{{'));
const client = configured ? createCloudgatePlatform(config) : null;

let worker;
const getWorker = globalThis.isSecureContext && 'serviceWorker' in navigator
  ? () => worker ??= navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready)
      .catch(error => { worker = null; throw error; })
  : null;
getWorker?.().catch(() => {}); // An unavailable worker must not block the reader or sign-in.

let account, signingOut = false;
const currentId = () => String(client.auth.getUser()?.id ?? '');
function requireUser(id) {
  if (!id || id !== currentId()) throw new Error('Session changed. Please sign in again.');
}

// Bind each request to the account that opened the inbox. The SDK can refresh
// and retry after a 401, including while another tab signs in as someone else.
function openAccount(id) {
  const { auth, config, resolveAppIdentity } = client;
  const request = createIdpClient({
    auth, apiUrl: config.apiUrl,
    fetchImpl(url, options) {
      requireUser(id);
      return fetch(url, options);
    },
  });
  const push = createWebPush({ auth, config, request, resolveAppIdentity }, getWorker);
  const inbox = createNotificationsClient({ request, resolveAppIdentity });
  // Check silently on sign-in, including a previous opt-in or a pending removal.
  // The first pushStatus call can reuse this check without a second registration.
  return { id, inbox, push, firstCheck: push.check(id) };
}

const renew = () => { if (account) void account.push.check(account.id, false); };
const clearSubscription = () => createWebPush(client, getWorker).check(null, false);
async function initialize() {
  if (!client) return;
  await client.initialize();
  let previous = currentId();
  client.auth.subscribe(() => {
    const id = currentId();
    if (id === previous) return;
    previous = id;
    account = null;
    if (!id) void clearSubscription();
    if (!signingOut) window.dispatchEvent(new Event('cloudgate-session-changed'));
  });
  client.auth.startSessionMonitor();
  window.addEventListener('online', renew);
  window.setInterval(renew, 24 * 60 * 60 * 1000);
}

// Consume and remove hosted sign-in parameters before Flutter starts routing.
const ready = initialize();
ready.catch(() => {}); // Forward initialization errors to Dart on its first session call.
function signOut(id) {
  requireUser(id);
  signingOut = true;
  // The SDK clears local credentials synchronously. A slow revocation request
  // must not leave the previous user's inbox visible while offline.
  try { void client.auth.logout({ redirectToLogin: false }); }
  finally { signingOut = false; }
}

async function session() {
  await ready;
  if (!client) return { configured: false, user: null };
  const id = currentId();
  if (!id) {
    account = null;
    await clearSubscription();
    return { configured, user: null };
  }
  let profile;
  try { profile = await client.profile.get(); }
  catch (error) {
    // A 401 after the SDK's refresh attempt means this session was revoked.
    // Keep the session on transient network failures so the user can retry.
    if (error.status !== 401) throw error;
    signOut(id);
    return { configured, user: null };
  }
  requireUser(id);
  if (String(profile.id) !== id) throw new Error('Unexpected profile.');
  if (account?.id !== id) account = openAccount(id);
  return { configured, user: { id, name: profile.name || '', email: profile.email || '' } };
}

function settings(owner, status) {
  owner.key = status.key;
  return {
    enabled: !!status.enabled, available: !!(status.key || status.enabled),
    message: status.message, retry: !!status.retry,
  };
}

async function perform(operation, input) {
  if (operation === 'session') return session();
  if (!client) throw new Error('Connect this app to Cloudgate first.');
  if (operation === 'signIn') {
    client.login(new URL('/?inbox=1', location.origin).href);
    return {};
  }
  const owner = account;
  requireUser(input.userId);
  if (owner?.id !== input.userId) throw new Error('Open the account before using the inbox.');
  const { id, inbox, push } = owner;
  let result;
  switch (operation) {
    case 'signOut':
      // Complete unregister while the bearer is valid. Offline removal is
      // retried locally and must never prevent the SDK clearing credentials.
      await push.disable(id).catch(() => {});
      signOut(id);
      return {};
    case 'list':
      result = await inbox.list({ skip: input.skip, take: input.take, unreadOnly: input.unreadOnly });
      break;
    case 'read': result = await inbox.read(input.id); break;
    case 'readAll': result = await inbox.readAll(); break;
    case 'unreadCount': result = await inbox.unreadCount(); break;
    case 'pushStatus': {
      const check = owner.firstCheck ?? push.check(id);
      owner.firstCheck = null;
      result = settings(owner, await check);
      break;
    }
    case 'enablePush':
      // No awaits before enable: the notification prompt needs the tap's user activation.
      if (!owner.key) throw new Error('Check browser alert availability first.');
      result = settings(owner, await push.enable(id, owner.key));
      break;
    case 'disablePush':
      owner.firstCheck = null;
      await push.disable(id);
      result = settings(owner, await push.check(id));
      break;
    default: throw new Error('Unsupported inbox operation.');
  }
  requireUser(id);
  if (account !== owner) throw new Error('Session changed.');
  return result;
}

// Dart exchanges JSON only. Tokens, browser subscriptions and VAPID keys stay in JS.
globalThis.cloudgateFieldNotes = Object.freeze({
  async call(operation, json = '{}') {
    return JSON.stringify(await perform(operation, JSON.parse(json)));
  },
});
