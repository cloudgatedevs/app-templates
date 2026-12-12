import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { setImmediate as tick } from 'node:timers/promises';
import test from 'node:test';
import { createNotificationAdapter } from './notifications.mjs';

const api = 'https://tenant.example.test/api/idp/demo/';
const session = accessToken => ({ accessToken, expires: Date.now() + 300000 });
const page = { skip: 0, take: 25, unreadOnly: false };
const item = {
  id: 'cfc5bd28-2e33-4764-a046-e0149aa0b356', title: 'Update', body: 'Available',
  creationTime: '2026-11-05T12:00:00.000Z', isRead: false, readAtUtc: null,
  style: 'success', actionUrl: '/actions', actionLabel: 'View',
};

function setup(t, reply) {
  const calls = [], sockets = [];
  class FakeSocket extends EventTarget {
    constructor(url) {
      super();
      this.url = new URL(url);
      this.sent = [];
      this.closed = false;
      sockets.push(this);
    }
    frame(type, environment = 'sbx') {
      this.dispatchEvent(new MessageEvent('message', {
        data: JSON.stringify({ type, environment, secret: 'must never reach Flutter' }),
      }));
    }
    send(message) { this.sent.push(message); }
    close() { this.closed = true; }
  }
  const adapter = createNotificationAdapter({
    api, environment: 'sbx', WebSocketImpl: FakeSocket,
    async fetchImpl(url, options) {
      const call = { url, ...options, body: JSON.parse(options.body) };
      calls.push(call);
      if (reply) return reply(call);
      return Response.json({ ticket: calls.length.toString(16).padStart(64, '0'), expiresInSeconds: 30 });
    },
  });
  const first = session('first-fixture'), second = session('second-fixture');
  t.after(() => { adapter.close(first); adapter.close(second); });
  const poll = (cursor, entry = first, signal) => adapter.request(entry, 'changes', { cursor }, signal);
  return { ...adapter, calls, sockets, poll, first, second };
}

test('only the four app-user operations reach the fixed IdP tenant with a server-held bearer', async t => {
  const replies = {
    list: { totalCount: 1, items: [{ ...item, privateData: 'hidden' }] },
    'unread-count': { unreadCount: 3 },
    read: { read: true },
    'read-all': { updatedCount: 2 },
  };
  const { request, first, calls } = setup(t, call =>
    Response.json({ success: true, result: { ...replies[call.url.split('/').pop()], secret: 'hidden' } }));
  for (const [op, input, output] of [
    ['list', page, { totalCount: 1, items: [item] }],
    ['unread-count', {}, { unreadCount: 3 }],
    ['read', { id: item.id }, { read: true }],
    ['read-all', {}, { updatedCount: 2 }],
  ]) {
    assert.deepEqual(await request(first, op, input), [200, output]);
    const { url, method, redirect, headers, body } = calls.at(-1);
    assert.equal(url, api + 'notifications/' + op);
    assert.equal(method, 'POST');
    assert.equal(redirect, 'error');
    assert.equal(headers.Authorization, 'Bearer first-fixture');
    assert.deepEqual(body, { ...input, environment: 'sbx' });
  }
});

test('no user override, arbitrary route, raw ticket or invalid field reaches the server', async t => {
  const { request, first, calls } = setup(t);
  for (const op of ['send', 'socket-ticket', 'admin/notifications/send', '../profile', 'read?admin=true'])
    assert.deepEqual(await request(first, op, {}), [404]);
  for (const [op, data] of [
    ['list', { ...page, userId: 7 }], ['list', { ...page, environment: 'prod' }],
    ['list', { ...page, skip: -1 }], ['list', { ...page, take: 101 }],
    ['list', { ...page, unreadOnly: 1 }], ['read', { id: 'bad' }], ['read', { ...item }],
    ['read-all', { id: item.id }], ['unread-count', { tenant: 'other' }],
    ['changes', { cursor: -1 }], ['changes', { cursor: 0, url: 'http://example.test' }],
  ]) assert.deepEqual(await request(first, op, data), [400]);
  assert.deepEqual(await request({ ...first, expires: 0 }, 'list', page), [401]);
  assert.deepEqual(calls, []);
});

test('inbox strips unsafe links and sensitive response fields, rejects malformed results', async t => {
  const replies = [
    Response.json({ totalCount: 1, items: [{ ...item, actionUrl: '/%2fexample.test', owner: 21 }] }),
    Response.json({ totalCount: 1, items: [{ ...item, title: null }] }),
    Response.json({ debug: 'private' }, { status: 401 }),
    Response.json({ success: false, error: 'private' }),
  ];
  const { request, first } = setup(t, () => replies.shift());
  assert.deepEqual(await request(first, 'list', page), [200, {
    totalCount: 1, items: [{ ...item, actionUrl: null, actionLabel: null }],
  }]);
  for (const status of [502, 401, 502])
    assert.deepEqual(await request(first, 'list', page), [status]);
});

test('live updates stay in their session and every pending poll ends on logout', async t => {
  const { poll, first, second, sockets, calls, close } = setup(t);
  const firstReady = poll(0), concurrent = poll(0), other = poll(0, second);
  await tick();
  assert.equal(sockets.length, 2);
  const [one, two] = sockets;
  assert.equal(calls[0].url, api + 'notifications/socket-ticket');
  assert.deepEqual(calls[0].body, { environment: 'sbx' });
  assert.equal(calls[1].headers.Authorization, 'Bearer second-fixture');
  assert.equal(one.url.origin, 'wss://tenant.example.test');
  assert.equal(one.url.pathname, '/ws-idp-notifications');
  assert.equal(one.url.searchParams.get('environment'), 'sbx');
  assert.equal(one.url.searchParams.get('ticket').length, 64);
  assert.doesNotMatch(one.url.href, /fixture|access_token/);
  one.frame('ready');
  two.frame('ready');
  for (const ready of [firstReady, concurrent, other]) assert.deepEqual(await ready, [200, { cursor: 1 }]);
  const waiting = poll(1, second);
  const next = poll(1);
  one.frame('agentsChanged');
  one.frame('notificationsChanged', 'prod');
  one.frame('notificationsChanged');
  assert.deepEqual(await next, [200, { cursor: 2 }]);
  one.frame('notificationsChanged');
  assert.deepEqual(await poll(2), [200, { cursor: 3 }]);
  close(second);
  assert.deepEqual(await waiting, [401]);
  assert.equal(two.closed, true);
  assert.equal(one.closed, false);
  for (const event of ['message', 'close', 'error']) assert.equal(getEventListeners(two, event).length, 0);
  assert.deepEqual(await poll(1, second), [401]);
  close(first);
  assert.equal(one.closed, true);
});

test('heartbeat, long-poll timeout, idle cleanup and reconnect preserve the cursor', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { poll, sockets, calls } = setup(t);
  const start = poll(0);
  await tick();
  const socket = sockets[0];
  socket.frame('ready');
  await start;
  const quiet = poll(1);
  t.mock.timers.tick(20000);
  assert.deepEqual(await quiet, [200, { cursor: 1 }]);
  t.mock.timers.tick(5000);
  assert.deepEqual(socket.sent, ['ping']);
  t.mock.timers.tick(40000);
  assert.equal(socket.closed, true);
  const count = socket.sent.length;
  t.mock.timers.tick(50000);
  assert.equal(socket.sent.length, count);
  const next = poll(1);
  await tick();
  assert.equal(calls.length, 2);
  assert.notEqual(sockets[1].url.href, socket.url.href);
  sockets[1].frame('ready');
  assert.deepEqual(await next, [200, { cursor: 2 }]);
});

test('failed connections allow fallback and an aborted poll does not end a sibling poll', async t => {
  const { poll, sockets, first } = setup(t);
  const controller = new AbortController();
  const cancelled = poll(0, first, controller.signal);
  const next = poll(0);
  controller.abort();
  assert.deepEqual(await cancelled, [503]);
  await tick();
  sockets[0].dispatchEvent(new Event('error'));
  assert.deepEqual(await next, [503]);
  assert.equal(sockets[0].closed, true);
});

test('a socket that never announces readiness times out and releases its listeners', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { poll, sockets } = setup(t);
  const stalled = poll(0);
  await tick();
  sockets[0].frame('notificationsChanged');
  sockets[0].frame('ready', 'prod');
  t.mock.timers.tick(20000);
  assert.deepEqual(await stalled, [503]);
  assert.equal(sockets[0].closed, true);
  assert.equal(getEventListeners(sockets[0], 'message').length, 0);
});

test('a refused or unavailable ticket never opens a socket or forwards upstream errors', async t => {
  for (const [status, expected] of [[401, 401], [429, 503], [502, 503]]) {
    const { poll, sockets } = setup(t, () => Response.json({ error: 'private' }, { status }));
    assert.deepEqual(await poll(0), [expected]);
    assert.equal(sockets.length, 0);
  }
});

test('logout cancels an in-flight ticket and suppresses late inbox responses', async t => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const { request, first, poll, sockets, close, calls } = setup(t, async ({ url }) => {
    await pending;
    return url.endsWith('ticket') ? Response.json({ ticket: '1'.repeat(64) }) :
      Response.json({ totalCount: 1, items: [item] });
  });
  const inbox = request(first, 'list', page);
  const wait = poll(0);
  close(first);
  finish();
  assert.deepEqual(await inbox, [401]);
  assert.deepEqual(await wait, [401]);
  assert.equal(sockets.length, 0);
  assert.equal(calls.every(call => call.signal.aborted), true);
});
