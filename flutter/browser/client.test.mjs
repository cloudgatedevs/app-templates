import assert from 'node:assert/strict';
import { createECDH, randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const customer = new URL('../../customer-app/', import.meta.url);
test('Web Push adapter matches the customer-app source', { skip: !existsSync(customer) }, async () => {
  const source = url => readFile(url, 'utf8').then(text => text.replaceAll('\r\n', '\n'));
  assert.equal(await source(new URL('./webPush.js', import.meta.url)),
    await source(new URL('src/services/webPush.js', customer)));
});

const origin = 'http://localhost:3203';
const key = () => createECDH('prime256v1').generateKeys().toString('base64url');
const token = sub => 'e30.' + Buffer.from(JSON.stringify({ sub, exp: Date.now() / 1000 + 3600 })).toString('base64url') + '.test';
const scope = { platform: 'web', appId: 'localhost', environment: 'sbx' };
const owner = { userId: '1' };

// Use the actual SDK and bridge, replacing only browser state and network boundaries.
async function fixture(t, { configured = true, signedIn = true } = {}) {
  const config = {
    idpBaseUrl: 'https://hub.example.invalid', apiUrl: 'https://api.example.invalid',
    tenancyName: 'qa', webAppId: randomUUID(), environment: 'sbx',
  };
  const location = new URL('/?inbox=1', origin);
  if (signedIn) {
    location.searchParams.set('access_token', token('1'));
    location.searchParams.set('refresh_token', 'test-refresh');
  }
  const store = new Map();
  const localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: key => store.delete(key),
  };
  t.mock.method(globalThis, 'setInterval', () => 1);
  const window = Object.assign(new EventTarget(), {
    location, localStorage, setInterval,
    history: { replaceState(_state, _title, href) { location.href = new URL(href, origin).href; } },
    __CG_ANALYTICS__: { webAppId: config.webAppId, isProduction: false },
  });
  const calls = [];
  const state = { prompts: 0, publicKey: key(), subscription: null, calls, window, store };
  const Notification = {
    permission: 'default',
    async requestPermission() {
      state.prompts++;
      return this.permission = 'granted';
    },
  };
  const pushManager = {
    async getSubscription() { return state.subscription; },
    async subscribe({ userVisibleOnly, applicationServerKey }) {
      assert.equal(userVisibleOnly, true);
      assert.equal(Notification.permission, 'granted');
      assert.equal(Buffer.from(applicationServerKey).toString('base64url'), state.publicKey);
      const endpoint = 'https://fcm.googleapis.com/wp/test-' + randomUUID();
      const keys = { p256dh: key(), auth: randomBytes(16).toString('base64url') };
      return state.subscription = {
        options: { applicationServerKey: applicationServerKey.buffer },
        toJSON: () => ({ endpoint, keys }),
        unsubscribe: async () => { state.subscription = null; return true; },
      };
    },
  };
  const serviceWorker = {
    ready: Promise.resolve({ pushManager }),
    async register(url) { state.worker = url; return this.ready; },
    async getRegistration() { return this.ready; },
  };
  const fetch = async (url, options) => {
    const path = url.split('/api/idp/qa/')[1];
    assert.equal(url, config.apiUrl + '/api/idp/qa/' + path);
    const authorization = options.headers.Authorization;
    const body = options.body && JSON.parse(options.body);
    calls.push({ path, body, authorization });
    if (path === 'Logout') return Response.json({});
    if (path === 'Refresh') return Response.json({}, { status: 401 });
    assert.equal(authorization, 'Bearer ' + store.get('idp_access_token'));
    if (path === 'profile' && state.profileError) return Response.json({}, { status: state.profileError });
    if (path === 'profile') return Response.json({ id: state.profileId || 1, name: 'Ana', email: 'ana@example.invalid' });
    if (path === 'notifications/list') return Response.json({ items: [], totalCount: 0 });
    if (path === 'notifications/unread-count') return Response.json({ unreadCount: 2 });
    if (path === 'notifications/read-all') return Response.json({ updatedCount: 2 });
    if (path === 'notifications/read') return state.onRead?.() ?? Response.json({ read: true });
    if (path === 'notifications/push/status') return Response.json({ configured: true, publicKey: state.publicKey });
    if (path === 'notifications/push/register') return Response.json({ registered: true });
    if (path === 'notifications/push/unregister') return Response.json({}, { status: 503 });
    throw new Error('Unexpected request ' + path);
  };
  const globals = {
    window, location, localStorage, fetch, isSecureContext: true, navigator: { serviceWorker },
    Notification, PushManager: class {}, cloudgateConfig: configured ? config : {}, cloudgateFieldNotes: null,
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  await import('./client.js?test=' + randomUUID());
  state.call = (operation, input = {}) => globalThis.cloudgateFieldNotes.call(operation, JSON.stringify(input)).then(JSON.parse);
  return state;
}

test('unconfigured app reads locally without contacting an IdP', async t => {
  const { call, calls } = await fixture(t, { configured: false, signedIn: false });
  assert.deepEqual(await call('session'), { configured: false, user: null });
  await assert.rejects(call('signIn'));
  assert.deepEqual(calls, []);
});

test('hosted sign-in returns to the inbox on the same origin', async t => {
  const { call, window } = await fixture(t, { signedIn: false });
  assert.deepEqual(await call('session'), { configured: true, user: null });
  await call('signIn');
  assert.equal(window.location.origin + window.location.pathname, 'https://hub.example.invalid/idp/qa/login');
  assert.equal(window.location.searchParams.get('returnUrl'), origin + '/?inbox=1');
});

test('a temporary outage preserves the session, a revoked bearer returns to sign-in', async t => {
  const state = await fixture(t);
  state.profileError = 503;
  await assert.rejects(state.call('session'));
  assert.equal(state.store.has('idp_access_token'), true);
  state.profileError = 401;
  assert.deepEqual(await state.call('session'), { configured: true, user: null });
  assert.equal(state.store.has('idp_access_token'), false);
  assert.equal(state.store.has('idp_refresh_token'), false);
});

test('session strips callback tokens and exposes only user-scoped inbox operations', async t => {
  const { call, calls, window } = await fixture(t);
  assert.deepEqual(await call('session'), { configured: true, user: { id: '1', name: 'Ana', email: 'ana@example.invalid' } });
  assert.equal(window.location.href, origin + '/?inbox=1');
  await call('pushStatus', owner);
  const before = calls.length;
  await assert.rejects(call('readAll', { userId: '2' }));
  await assert.rejects(call('list'));
  await assert.rejects(call('admin/notifications/send', owner));
  assert.equal(calls.length, before);
  const query = { skip: 25, take: 25, unreadOnly: true };
  assert.deepEqual(await call('list', { ...owner, ...query, environment: 'prod' }), { items: [], totalCount: 0 });
  assert.deepEqual(calls.at(-1).body, { ...query, environment: 'sbx' });
  assert.deepEqual(await call('unreadCount', owner), { unreadCount: 2 });
  const id = randomUUID();
  assert.deepEqual(await call('read', { ...owner, id }), { read: true });
  assert.deepEqual(calls.at(-1).body, { id, environment: 'sbx' });
  assert.deepEqual(await call('readAll', owner), { updatedCount: 2 });
  assert.deepEqual(calls.at(-1).body, { environment: 'sbx' });
});

test('explicit opt-in, key rotation, opt-out and logout survive failed server unregister', async t => {
  const state = await fixture(t);
  const { call, calls } = state;
  await call('session');
  assert.equal(state.worker, '/sw.js');
  await assert.rejects(call('enablePush', owner));
  assert.equal((await call('pushStatus', owner)).available, true);
  assert.equal(state.prompts, 0);
  assert.deepEqual(calls.at(-1).body, scope);
  const enabling = call('enablePush', owner);
  assert.equal(state.prompts, 1, 'Permission is requested before any await');
  assert.equal((await enabling).enabled, true);
  const first = state.subscription.toJSON();
  assert.deepEqual(calls.at(-1).body, { ...scope, subscription: first });
  await call('pushStatus', owner);
  assert.deepEqual(state.subscription.toJSON(), first);
  state.publicKey = key();
  await call('pushStatus', owner);
  assert.notEqual(state.subscription.toJSON().endpoint, first.endpoint);
  assert.equal((await call('disablePush', owner)).enabled, false);
  assert.equal(state.subscription, null);
  await call('enablePush', owner);
  await call('signOut', owner);
  assert.equal(state.subscription, null);
  assert.deepEqual(calls.slice(-2).map(c => c.path), ['notifications/push/unregister', 'Logout']);
  assert.equal(state.store.has('idp_access_token'), false);
  assert.equal((await call('session')).user, null);
});

test('a changed bearer cannot retry a write or inherit the previous user’s opt-in', async t => {
  const state = await fixture(t);
  const { call, calls, window, store } = state;
  await call('session');
  await call('pushStatus', owner);
  await call('enablePush', owner);
  let changes = 0;
  window.addEventListener('cloudgate-session-changed', () => changes++);
  state.onRead = () => {
    store.set('idp_access_token', token('2'));
    state.profileId = 2;
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'idp_access_token' }));
    return Response.json({}, { status: 401 });
  };
  await assert.rejects(call('read', { ...owner, id: randomUUID() }));
  assert.equal(changes, 1);
  assert.equal(calls.filter(c => c.path === 'notifications/read').length, 1);
  assert.equal((await call('session')).user.id, '2');
  assert.equal((await call('pushStatus', { userId: '2' })).enabled, false);
  assert.equal(state.subscription, null);
  assert.equal(calls.filter(c => c.path === 'notifications/push/register').length, 1);
  assert.equal(calls.some(c => c.path === 'notifications/push/unregister'), false);
});

test('worker ignores private content and untrusted URLs on push and click', async () => {
  const handlers = {};
  let shown, opened, closed = 0, focused = 0, windows = [];
  const self = {
    location: { origin },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    registration: { showNotification: (title, options) => { shown = { title, ...options }; } },
    clients: { matchAll: async () => windows, openWindow: url => { opened = url; } },
  };
  const script = await readFile(new URL('../example/web/sw.js', import.meta.url), 'utf8');
  runInNewContext(script, { self, URL });
  const data = { title: 'Secret', body: 'Secret', url: 'https://untrusted.invalid' };
  const dispatch = (name, fields) => new Promise(resolve => handlers[name]({ ...fields, waitUntil: resolve }));
  await dispatch('push', { data: { json: () => data } });
  assert.deepEqual(shown, {
    title: 'New update', body: 'Open the app to review.', icon: '/icons/Icon-192.png', tag: 'cloudgate-inbox',
  });
  const notification = { data, close() { closed++; } };
  await dispatch('notificationclick', { notification });
  assert.equal(opened, origin + '/?inbox=1');
  opened = null;
  windows = [{ url: origin + '/#/', async navigate(url) { this.url = url; return this; }, focus() { focused++; } }];
  await dispatch('notificationclick', { notification });
  assert.equal(windows[0].url, origin + '/?inbox=1');
  assert.equal(opened, null);
  assert.equal(focused, 1);
  assert.equal(closed, 2);
});
