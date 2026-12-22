import assert from 'node:assert/strict';
import { createECDH, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const bundle = await readFile('dist/cloudgate.js', 'utf8');
const server = await preview({ configFile: false, publicDir: false, preview: { host: 'localhost', port: 3228 } });
const origin = new URL(server.resolvedUrls.local[0]).origin;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const errors = [];
const button = (page, name) => page.getByRole('button', { name });
const capture = process.env.CLOUDGATE_CAPTURE_PREVIEWS === 'true';

async function open(page, url) {
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', request => errors.push(request.url().split('?')[0]));
  await page.goto(url);
  await page.locator('flt-semantics-placeholder').evaluate(el => el.click());
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL), origin + '/sw.js');
}

async function dashboard(size, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' });
  await open(page, origin);
  await button(page, 'Save App design').waitFor();
  await button(page, 'Profile').waitFor();
  if (capture) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'preview-' + size + '.png' });
  }
  await button(page, 'Save App design').click();
  await button(page, 'Saved').click();
  await button(page, 'Remove App design').click();
  await button(page, 'Remove App design').waitFor({ state: 'hidden' });
  await button(page, 'Profile').click();
  await page.close();
}

async function account() {
  // Exercise the compiled Dart UI, SDK and real service worker without a tenant or an external push service.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const publicKey = createECDH('prime256v1').generateKeys().toString('base64url');
  const config = { idpBaseUrl: origin, apiUrl: origin, tenancyName: 'qa', webAppId: randomUUID(), environment: 'sbx' };
  const registration = { endpoint: 'https://fcm.googleapis.com/wp/fixture', keys: { p256dh: publicKey, auth: 'test' } };
  const id = randomUUID();
  let read = false;
  const requests = [];
  await page.route('**/cloudgate.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: bundle.replace(/^globalThis\.cloudgateConfig = .*?;\r?\n/, 'globalThis.cloudgateConfig = ' + JSON.stringify(config) + ';\n'),
  }));
  await page.addInitScript(subscription => {
    let current = null;
    let permission = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async () => permission = 'granted';
    PushManager.prototype.getSubscription = async () => current;
    PushManager.prototype.subscribe = async ({ applicationServerKey }) => current = {
      options: { applicationServerKey: applicationServerKey.buffer }, toJSON: () => subscription,
      unsubscribe: async () => { current = null; return true; },
    };
  }, registration);
  await page.route('**/api/idp/qa/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split('/api/idp/qa/')[1];
    const body = request.postDataJSON();
    requests.push({ path, body });
    if (path === 'notifications/read') read = body.id === id;
    const responses = {
      profile: { id: 1, name: 'Member', email: 'member@example.invalid' },
      'notifications/unread-count': { unreadCount: read ? 0 : 1 },
      'notifications/list': { totalCount: 1, items: [
        { id, title: 'Welcome', body: 'Explore your workspace', creationTime: new Date().toISOString(), isRead: read },
      ] },
      'notifications/read': { read },
      'notifications/push/status': { configured: true, publicKey },
      'notifications/push/register': { registered: true },
      'notifications/push/unregister': { registered: false },
      Logout: {},
    };
    if (!(path in responses)) errors.push('Unexpected API request ' + path);
    await route.fulfill({ json: responses[path] ?? {} });
  });
  const token = 'e30.' + Buffer.from(JSON.stringify({ sub: '1', exp: Date.now() / 1000 + 3600 })).toString('base64url') + '.fixture';
  await open(page, origin + '/?inbox=1&access_token=' + token + '&expires_in=3600');
  await button(page, 'Mark as read').click();
  await button(page, 'Mark as read').waitFor({ state: 'hidden' });
  assert.ok(read);
  assert.ok(!page.url().includes('access_token'));
  await button(page, 'Back').click();
  await button(page, 'Turn on alerts').click();
  await button(page, 'Turn off alerts').click();
  await button(page, 'Turn on alerts').waitFor();
  for (const action of ['register', 'unregister']) {
    const request = requests.find(r => r.path === 'notifications/push/' + action);
    assert.deepEqual(request?.body, { platform: 'web', appId: 'localhost', environment: 'sbx', subscription: registration });
  }
  await button(page, 'Sign out').click();
  await button(page, 'Sign in').waitFor();
  await page.close();
}

try {
  await dashboard('desktop', 1360, 840);
  await dashboard('mobile', 390, 844);
  await account();
  assert.deepEqual(errors, []);
  console.log('Flutter Web passed desktop, mobile, sign-in callback, inbox, Web Push opt-in/out and logout checks.');
} finally {
  await browser.close();
  await server.close();
}
