// Authenticated app-user notification routes. The host supplies its verified
// server-side session object (one per sign-in) and calls close on sign-out.
const guid = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value) &&
  value !== '00000000-0000-0000-0000-000000000000';
const count = value => Number.isSafeInteger(value) && value >= 0;
const exact = (data, keys) => data && typeof data === 'object' && !Array.isArray(data) &&
  Object.keys(data).length === keys.length && keys.every(key => Object.hasOwn(data, key));

function pushIds(ids = []) {
  if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && /^[A-Za-z0-9_.-]+$/.test(id)))
    throw new Error('Expected an array of explicit push app IDs');
  return new Set(ids);
}

function pushFields(fields, withToken) {
  if (!exact(fields, withToken ? ['platform', 'appId', 'token'] : ['platform', 'appId']) ||
      !['android', 'ios'].includes(fields.platform) ||
      typeof fields.appId !== 'string' || !fields.appId) return false;
  if (!withToken) return true;
  if (typeof fields.token !== 'string') return false;
  return fields.platform === 'android' ? /^[A-Za-z0-9:_.-]{20,4096}$/.test(fields.token) :
    /^(?:[A-Fa-f0-9]{2}){16,256}$/.test(fields.token);
}

function validate(op, fields) {
  switch (op) {
    case 'push/status': return pushFields(fields, false);
    case 'push/register':
    case 'push/unregister': return pushFields(fields, true);
    case 'list':
      return exact(fields, ['skip', 'take', 'unreadOnly']) && count(fields.skip) &&
        fields.skip <= 2147483647 && Number.isInteger(fields.take) &&
        fields.take >= 1 && fields.take <= 100 && typeof fields.unreadOnly === 'boolean';
    case 'read': return exact(fields, ['id']) && guid(fields.id);
    case 'read-all':
    case 'unread-count': return exact(fields, []);
    case 'changes': return exact(fields, ['cursor']) && count(fields.cursor);
    default: return null;
  }
}

function safeAction(value) {
  if (typeof value !== 'string' || !value || value.length > 2048) return null;
  try {
    let decoded = value;
    for (let i = 0; i < 3; i++) {
      if (/[\\\x00-\x1f\x7f]/.test(decoded) || decoded.startsWith('//')) return null;
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
    if (/[\\\x00-\x1f\x7f]/.test(decoded) || decoded.startsWith('//')) return null;
    if (value.startsWith('/')) return value;
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return value;
  } catch { /* Leave invalid links out of the inbox. */ }
  return null;
}

function notification(item) {
  const { id, title, body, style, creationTime, readAtUtc = null, isRead } = item;
  const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
  if (!guid(id) || typeof title !== 'string' || title.length > 160 ||
      typeof body !== 'string' || body.length > 4000 ||
      !['info', 'success', 'warning', 'danger'].includes(style) ||
      !date(creationTime) || (readAtUtc !== null && !date(readAtUtc)) ||
      typeof isRead !== 'boolean') throw new Error('Malformed notification');
  const actionUrl = safeAction(item.actionUrl);
  const actionLabel = actionUrl && typeof item.actionLabel === 'string' &&
    item.actionLabel.length <= 80 ? item.actionLabel : null;
  return { id, title, body, style, creationTime, readAtUtc, isRead, actionUrl, actionLabel };
}

function result(op, data, take) {
  // Never echo a device token, upstream envelope or diagnostic to the client.
  if (op === 'push/status' && typeof data.configured === 'boolean') return { configured: data.configured };
  if (op === 'push/register' && data.registered === true) return { registered: true };
  if (op === 'push/unregister' && data.unregistered === true) return { unregistered: true };
  if (op === 'list' && count(data.totalCount) && Array.isArray(data.items) && data.items.length <= take)
    return { totalCount: data.totalCount, items: data.items.map(notification) };
  if (op === 'read' && data.read === true) return { read: true };
  if (op === 'read-all' && count(data.updatedCount)) return { updatedCount: data.updatedCount };
  if (op === 'unread-count' && count(data.unreadCount)) return { unreadCount: data.unreadCount };
  throw new Error('Malformed response');
}

// One server-side socket per active session. Only changes in the sequence
// number cross the long poll. The app retrieves content via authenticated POST.
function liveFeed({ ticket, socketURL, environment, WebSocketImpl, pollMs, idleMs }) {
  let cursor = 0;
  let connection;
  let idle;
  const waiting = new Set();

  function stop(link, status = 503) {
    if (!link || connection !== link) return;
    connection = undefined;
    clearTimeout(idle);
    clearInterval(link.ping);
    link.controller.abort();
    try { link.socket?.close(); } catch { /* Already disconnected. */ }
    for (const finish of waiting) finish(status);
  }

  async function connect(link) {
    try {
      const { signal } = link.controller;
      const [status, data] = await ticket(signal);
      if (signal.aborted) return;
      if (status !== 200 || !/^[a-f0-9]{64}$/i.test(data?.ticket))
        return stop(link, status === 401 ? 401 : 503);
      const url = new URL(socketURL);
      url.searchParams.set('environment', environment);
      url.searchParams.set('ticket', data.ticket);
      const socket = link.socket = new WebSocketImpl(url.href);
      const lost = () => stop(link);
      socket.addEventListener('close', lost, { signal });
      socket.addEventListener('error', lost, { signal });
      socket.addEventListener('message', event => {
        if (signal.aborted || typeof event.data !== 'string' || event.data.length > 4096) return;
        let frame;
        try { frame = JSON.parse(event.data); } catch { return; }
        if (frame?.environment !== environment) return;
        if (frame.type === 'ready' && !link.ready) {
          link.ready = true;
          link.ping = setInterval(() => {
            try { socket.send('ping'); } catch { lost(); }
          }, 25000).unref();
        } else if (frame.type !== 'notificationsChanged' || !link.ready) return;
        cursor++;
        for (const finish of waiting) finish(200);
      }, { signal });
    } catch { stop(link); }
  }

  function poll(last, signal) {
    if (signal?.aborted) return [503];
    if (last > cursor) return [400];
    if (waiting.size >= 4) return [429];
    clearTimeout(idle);
    const fresh = !connection;
    const link = connection ??= { controller: new AbortController(), ready: false };
    return new Promise(resolve => {
      function finish(status) {
        if (!waiting.delete(finish)) return;
        clearTimeout(timeout);
        signal?.removeEventListener('abort', cancel);
        if (!waiting.size && link === connection) {
          idle = setTimeout(() => stop(link), idleMs).unref();
        }
        resolve(status === 200 ? [200, { cursor }] : [status]);
      }
      const cancel = () => finish(503);
      const timeout = setTimeout(() => link.ready ? finish(200) : stop(link), pollMs);
      signal?.addEventListener('abort', cancel, { once: true });
      waiting.add(finish);
      if (fresh) void connect(link);
      else if (link.ready && last < cursor) finish(200);
    });
  }

  return { poll, close: () => stop(connection, 401) };
}

export function createNotificationAdapter({
  api, environment, fetchImpl = fetch, WebSocketImpl = globalThis.WebSocket,
  pollMs = 20000, idleMs = 45000, pushAppIds = {},
}) {
  // The host opts in separately for each platform. Never trust a client-supplied allowlist.
  const allowed = { android: pushIds(pushAppIds.android), ios: pushIds(pushAppIds.ios) };
  const base = new URL(api);
  if (!['sbx', 'prod'].includes(environment) ||
      !/^\/api\/idp\/[\w.-]+\/$/.test(base.pathname) ||
      base.search || base.hash || base.username || base.password ||
      (base.protocol !== 'https:' && !(base.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)))) {
    throw new Error('Expected a fixed tenant IdP base URL and environment');
  }
  const socketURL = new URL('/ws-idp-notifications', base);
  socketURL.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
  const sessions = new WeakMap();

  function open(entry) {
    const lifetime = new AbortController();
    async function post(op, fields, signal) {
      const signals = [lifetime.signal, AbortSignal.timeout(15000)];
      if (signal) signals.push(signal);
      const response = await fetchImpl(base.href + 'notifications/' + op, {
        method: 'POST', redirect: 'error', signal: AbortSignal.any(signals),
        headers: { Authorization: 'Bearer ' + entry.accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, environment }),
      });
      if (!response.ok) {
        const status = [400, 401, 403, 404, 429, 503].includes(response.status) ? response.status : 502;
        return [status];
      }
      const data = await response.json();
      if (data?.success === false) return [502];
      return [200, data?.result ?? data];
    }
    const feed = liveFeed({
      ticket: signal => post('socket-ticket', {}, signal),
      socketURL, environment, WebSocketImpl, pollMs, idleMs,
    });
    const session = { post, feed, lifetime };
    sessions.set(entry, session);
    return session;
  }

  async function request(entry, op, fields, signal) {
    if (!entry?.accessToken || !(entry.expires > Date.now())) return [401];
    const valid = validate(op, fields);
    if (!valid) return [valid === null ? 404 : 400];
    if (op.startsWith('push/') && !allowed[fields.platform].has(fields.appId)) return [403];
    const { post, feed, lifetime } = sessions.get(entry) ?? open(entry);
    const expired = () => lifetime.signal.aborted || entry.expires <= Date.now();
    if (expired()) return [401];
    try {
      if (op === 'changes') {
        const reply = await feed.poll(fields.cursor, signal);
        return expired() ? [401] : reply;
      }
      const [status, data] = await post(op, fields, signal);
      if (expired()) return [401];
      return status === 200 ? [200, result(op, data, fields.take)] : [status];
    } catch { return [expired() ? 401 : 502]; }
  }

  function close(entry) {
    // Session expiry stops live requests. Device opt-in lasts until explicit unregistration.
    const session = sessions.get(entry);
    if (!session) return;
    session.lifetime.abort();
    session.feed.close();
  }
  return { request, close };
}
