// Local review only. This server never forwards requests to a Cloudgate tenant.
import { createServer, mergeConfig } from 'vite';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS, BACKOFFICE_PERMISSION_KEYS } from '@cloudgatedevs/cloudgate-client-react/platform';
import config from '../vite.config.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const origin = 'http://127.0.0.1:4180';
const webAppId = '12345678-1234-1234-1234-123456789abc';
const revision = '00000000-0000-0000-0000-000000000000';
const token = `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify({ sub: '1', name: 'Demo Owner', exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url')}.demo`;
const users = [
  { id: 1, name: 'Demo', surname: 'Owner', email: 'owner@example.invalid', role: 'Admin', isActive: true },
  { id: 2, name: 'Ava', surname: 'Nkosi', email: 'ava@example.invalid', role: 'Member', isActive: true },
  { id: 3, name: 'Sam', surname: 'Taylor', email: 'sam@example.invalid', role: 'Member', isActive: false },
];
const values = { ...DEFAULT_SETTINGS, app_name: 'Business Workspace · Demo', app_tagline: 'Read-only sample data', enable_public_website: 'false', footer_note: 'Local template review. No live tenant is connected.' };
const permissions = BACKOFFICE_PERMISSION_KEYS.filter(key => key.endsWith('.view') || key.endsWith('.access'));
const notifications = [{ id: 'demo-notification', title: 'Welcome to your workspace', body: 'Explore people, media and appearance. This preview uses read-only sample data.', creationTime: '2026-12-03T08:00:00Z', isRead: true, actionUrl: '/backoffice/example', actionLabel: 'Explore workspace' }];
const env = {
  VITE_IDP_BASE_URL: `${origin}/__demo/auth`, VITE_IDP_API_URL: `${origin}/__demo`,
  VITE_IDP_TENANCY_NAME: 'demo', VITE_IDP_RETURN_URL: `${origin}/backoffice`,
  VITE_CLOUDGATE_WEB_APP_ID: webAppId, VITE_CLOUDGATE_API_ENV: 'sbx',
  VITE_CLOUDGATE_API_URL: `${origin}/__demo`, VITE_CLOUDGATE_API_PROJECT: '',
  VITE_CLOUDGATE_MEDIA_FOLDER: '', VITE_API_KEY: '', VITE_API_SECRET: '',
  VITE_WORKSPACE_MODULES: 'people,media,branding,notifications',
};
const demo = {
  name: 'cloudgate-local-demo',
  transformIndexHtml() {
    return [{ tag: 'script', injectTo: 'head-prepend', children: `localStorage.setItem('idp_access_token', ${JSON.stringify(token)});` }];
  },
  configureServer(server) {
    const sockets = new WebSocketServer({ noServer: true });
    server.httpServer.on('upgrade', (request, socket, head) => {
      const url = new URL(request.url, origin);
      if (url.pathname !== '/__demo/ws-idp-notifications') return;
      if (request.headers.origin !== origin || url.searchParams.get('ticket') !== 'demo-ticket') return socket.destroy();
      sockets.handleUpgrade(request, socket, head, ws => ws.send(JSON.stringify({ type: 'ready', environment: 'sbx' })));
    });
    server.httpServer.on('close', () => { for (const socket of sockets.clients) socket.terminate(); sockets.close(); });
    server.middlewares.use(async (request, response, next) => {
      const url = new URL(request.url, origin), route = url.pathname.replace(/^\/__demo/, '');
      const reply = (data, status = 200) => { response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); response.end(JSON.stringify(data)); };
      if (url.pathname === '/cg-analytics.json') return reply({ webAppId, isProduction: false });
      if (!url.pathname.startsWith('/__demo/')) return next();
      if (route.startsWith('/auth')) { response.writeHead(302, { Location: '/backoffice' }); return response.end(); }
      let body = {};
      try {
        const chunks = []; let size = 0;
        for await (const chunk of request) { size += chunk.length; if (size > 65536) return reply({ message: 'Demo request is too large.' }, 413); chunks.push(chunk); }
        if (chunks.length) body = JSON.parse(Buffer.concat(chunks).toString());
      } catch { return reply({ message: 'Invalid demo request.' }, 400); }
      const action = route.split('/').pop();
      const page = items => ({ items: items.slice(body.skip || 0, (body.skip || 0) + (body.take || 25)), totalCount: items.length });
      if (request.method === 'GET' && route === '/api/idp/demo/website') return reply({ values, revision, allowSelfRegistration: false });
      if (request.method === 'GET' && action === 'profile') return reply({ ...users[0], rolePermissions: permissions.map(key => ({ key, value: 'true' })) });
      if (action === 'Logout') return reply({});
      if (action === 'socket-ticket') return reply({ ticket: 'demo-ticket' });
      if (action === 'sdk-status') return reply({ updateAvailable: false });
      if (route.endsWith('/agents/overview')) return reply({ canChat: false, agents: [], openInsightCount: 0 });
      if (route.endsWith('/agents/attention')) return reply({ items: [], totalCount: 0 });
      if (request.method === 'GET' && action === 'cloudgate-link') return reply({ linked: false, available: false });
      if (route.includes('/admin/users/')) {
        if (action === 'list') return reply(page(users.filter(user => JSON.stringify(user).toLowerCase().includes((body.filter || '').toLowerCase()))));
        if (action === 'details') return reply(users.find(user => user.id === body.id) || users[0]);
        if (action === 'invitation-app') return reply({ webAppId, name: values.app_name, url: origin });
        if (action === 'role-options') return reply({ items: [{ id: 1, name: 'Admin' }, { id: 2, name: 'Member' }] });
      }
      if (route.endsWith('/admin/roles/list')) return reply({ items: [{ id: 1, name: 'Admin', isDefault: false, userCount: 1, permissions: permissions.map(key => ({ key, value: 'true' })) }, { id: 2, name: 'Member', isDefault: true, userCount: 2, permissions: [] }] });
      if (route.includes('/admin/appearance/') && action === 'details') return reply({ values, revision });
      if (route.endsWith('/notifications/unread-count')) return reply({ result: { unreadCount: 0 } });
      if (route.endsWith('/notifications/list')) return reply({ result: page(body.unreadOnly ? [] : notifications) });
      if (route.endsWith('/admin/notifications/history')) return reply(page([]));
      if (request.method === 'GET' && action === 'files') return reply({ items: [], total: 0 });
      if (request.method === 'GET' && action === 'registration') return reply({ allowSelfRegistration: false, scope: 'tenant' });
      return reply({ message: 'This is a read-only template preview. Connect a Cloudgate tenant to use this action.', code: 'demo-read-only' }, 403);
    });
  },
};
const server = await createServer(mergeConfig(config({ mode: 'development' }), {
  root, configFile: false, envFile: false, plugins: [demo],
  define: Object.fromEntries(Object.entries(env).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
  server: { host: '127.0.0.1', port: 4180, strictPort: true },
}));
await server.listen();
console.log(`Business Workspace review: ${origin}/backoffice (read-only sample data)`);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await server.close(); process.exit(0); });
