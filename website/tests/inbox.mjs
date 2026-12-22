import assert from 'node:assert/strict';
import { createECDH, randomUUID } from 'node:crypto';

// Run the compiled site with its real worker and SDK. Only the IdP responses
// and browser subscription are fixtures, so these checks never send a push.
export async function checkWebsiteInbox(browser, origin, token) {
  const context = await browser.newContext({ viewport: { width: 320, height: 740 }, reducedMotion: 'reduce' });
  const errors = [], calls = [];
  const otherToken = 'e30.' + Buffer.from(JSON.stringify({ sub: '2', exp: Date.now() / 1000 + 3600 })).toString('base64url') + '.test';
  const publicKey = createECDH('prime256v1').generateKeys().toString('base64url');
  const subscription = { endpoint: 'https://fcm.googleapis.com/wp/test', keys: { p256dh: publicKey, auth: 'test' } };
  const id = randomUUID();
  let read = false;
  await context.addInitScript(subscription => {
    let current = null, permission = 'default';
    window.promptCount = 0;
    window.unsubscribeCount = 0;
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async () => { window.promptCount++; return permission = 'granted'; };
    PushManager.prototype.getSubscription = async () => current;
    PushManager.prototype.subscribe = async ({ applicationServerKey, userVisibleOnly }) => {
      if (!userVisibleOnly || applicationServerKey.length !== 65) throw new Error('Invalid subscription');
      current = {
        options: { applicationServerKey: applicationServerKey.buffer },
        toJSON: () => subscription,
        unsubscribe: async () => { window.unsubscribeCount++; current = null; return true; },
      };
      return current;
    };
  }, subscription);
  await context.route('https://hub.example.invalid/**', route => route.fulfill({ body: 'Hosted sign-in' }));
  await context.route('https://api.example.invalid/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/idp/qa/', '');
    const bearer = request.headers().authorization;
    const user = bearer === 'Bearer ' + token ? 1 : bearer === 'Bearer ' + otherToken ? 2 : null;
    const body = request.postDataJSON();
    calls.push({ path, body, user });
    if (path === 'notifications/read') read = user === 1 && body.id === id;
    const responses = {
      profile: { id: user, name: user === 1 ? 'Alex' : 'Mira' },
      'notifications/list': { totalCount: 1, items: [{ id, title: 'Private message for ' + user, body: 'Hello', isRead: read }] },
      'notifications/read': { read },
      'notifications/socket-ticket': { code: 'unavailable' },
      'notifications/push/status': { configured: true, publicKey },
      'notifications/push/register': { registered: true },
      'notifications/push/unregister': { registered: false },
    };
    if (!user || !Object.hasOwn(responses, path)) errors.push('Unexpected request ' + path);
    return route.fulfill({ json: responses[path] || {}, status: path.endsWith('socket-ticket') ? 404 : 200 });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog', { name: 'Your inbox' });
  const on = button('Turn on alerts'), off = button('Turn off alerts');
  try {
    await page.goto(origin);
    await button('Inbox').click();
    await dialog.waitFor();
    assert.equal(calls.length, 0);
    assert.equal(await page.evaluate(() => window.promptCount), 0);
    await button('Sign in').click();
    await page.waitForURL('https://hub.example.invalid/**');
    assert.equal(new URL(page.url()).searchParams.get('returnUrl'), origin + '/?inbox=1');

    await page.goto(origin + '/?inbox=1&access_token=' + token + '&expires_in=3600');
    await dialog.waitFor();
    await on.waitFor();
    assert.equal(page.url(), origin + '/?inbox=1');
    assert.equal(await page.evaluate(() => window.promptCount), 0);
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).active.scriptURL), origin + '/sw.js');
    assert.equal(await page.locator('[aria-label="Website owner tools"]').count(), 0);
    await page.getByText('Private message for 1').waitFor();
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
    await button('Mark as read').click();
    await button('Mark as read').waitFor({ state: 'hidden' });
    assert.ok(read);
    await on.click();
    await off.waitFor();
    assert.equal(await page.evaluate(() => window.promptCount), 1);
    await off.click();
    await on.waitFor();
    for (const action of ['register', 'unregister']) {
      const call = calls.find(item => item.path === 'notifications/push/' + action);
      assert.equal(call?.user, 1);
      assert.deepEqual(call.body, { platform: 'web', appId: new URL(origin).hostname, environment: 'sbx', subscription });
    }

    // A sign-in from another tab must clear the old subscription and old messages.
    await on.click();
    await off.waitFor();
    const other = await context.newPage();
    await other.goto(origin + '/favicon.png');
    await other.evaluate(value => localStorage.setItem('idp_access_token', value), otherToken);
    await page.getByText('Private message for 2').waitFor();
    await on.waitFor();
    assert.equal(await page.getByText('Private message for 1').count(), 0);
    assert.equal(await page.evaluate(() => window.unsubscribeCount), 2);
    assert.ok(!calls.find(item => item.user === 2 && item.path === 'notifications/push/register'));

    await on.click();
    await off.waitFor();
    await button('Sign out').click();
    await button('Sign in').waitFor();
    assert.ok(calls.find(item => item.user === 2 && item.path === 'notifications/push/unregister'));
    assert.equal(await page.evaluate(() => window.unsubscribeCount), 3);
    assert.equal(await page.getByText('Private message for 2').count(), 0);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForURL(origin + '/');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}
