import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { chromium } from 'playwright';
import { startDemo } from '../scripts/demo.mjs';
const {server,origin,calls}=await startDemo(3183);
const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
const errors=[], contexts=[];
async function open(path,viewport={width:1440,height:1000}) {
  const context=await browser.newContext({viewport});contexts.push(context);
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===origin ? route.continue() : route.fulfill({status:200,body:'',contentType:url.pathname.endsWith('.css')?'text/css':'text/plain'});
  });
  const page=await context.newPage();page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+path,{waitUntil:'domcontentloaded'});return page;
}
async function shown(locator){await locator.waitFor({state:'visible'});}
function holdResponse() {
  let release;
  const promise = new Promise(resolve => { release = resolve; });
  return { promise, release };
}
async function submitRequest(page, title) {
  await page.getByRole('button', { name: 'New request', exact: true }).click();
  await page.getByLabel('Request title', { exact: true }).fill(title);
  await page.getByLabel('A few details', { exact: true }).fill('Review the latest project brief.');
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
}
try {
  const guest=await open('/?demoRole=guest');
  await shown(guest.getByRole('heading',{name:'A little clarity. A lot of possibility.'}));
  assert.equal(await guest.getByText('Build with AI',{exact:true}).count(),0);
  assert.equal(calls.some(call=>call.route.endsWith('/profile')),false,'Visitor does not request a profile');
  assert.equal(await guest.getByRole('link', { name: 'Inbox' }).count(), 0);
  const capturePreviews = process.env.CLOUDGATE_CAPTURE_PREVIEWS === 'true';
  if (capturePreviews) await guest.screenshot({path:'preview-desktop.png',fullPage:true,animations:'disabled'});
  await guest.setViewportSize({width:390,height:844});
  assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if (capturePreviews) await guest.screenshot({path:'preview-mobile.png',fullPage:true,animations:'disabled'});
  await guest.getByRole('link',{name:'Open your workspace'}).click();
  await shown(guest.getByRole('heading',{name:'Welcome back, Alex.'}));
  assert.equal(calls.some(call=>call.route.startsWith('/auth/')),true,'Protected page uses hosted sign-in flow');

  const customer=await open('/account?demoRole=customer');
  await shown(customer.getByRole('button',{name:/A fresh direction for our studio/}));
  assert.equal(await customer.locator('.ba-request-row').count(),3,'Customer sees only their requests');
  assert.equal(await customer.getByRole('link',{name:'Manage business',exact:true}).count(),0);
  await customer.getByRole('button',{name:'Completed',exact:true}).click();
  assert.equal(await customer.locator('.ba-request-row').count(),1);
  await customer.getByRole('button',{name:'All requests',exact:true}).click();
  await customer.getByRole('textbox',{name:'Search requests'}).fill('studio');
  assert.equal(await customer.locator('.ba-request-row').count(),1);
  await customer.locator('.ba-request-row').click();
  await shown(customer.getByRole('dialog'));
  await customer.keyboard.press('Escape');
  await customer.getByRole('dialog').waitFor({state:'hidden'});
  await shown(customer.locator('.ba-request-row:focus'));
  await customer.getByRole('button',{name:'New request',exact:true}).click();
  await customer.getByLabel('Request title',{exact:true}).fill('A new chapter');
  await customer.getByLabel('A few details',{exact:true}).fill('Review our ideas for the next project.');
  await customer.context().route('**/__demo/sbx/starter/requests',route=>route.request().method()==='POST'?route.fulfill({status:503,json:{message:'Service temporarily unavailable'}}):route.continue());
  await customer.getByRole('button',{name:'Send request',exact:true}).click();
  await shown(customer.getByRole('alert'));
  assert.equal(await customer.getByLabel('Request title',{exact:true}).inputValue(),'A new chapter');
  await customer.context().unroute('**/__demo/sbx/starter/requests');
  await customer.getByRole('button',{name:'Send request',exact:true}).click();
  await shown(customer.getByRole('status').filter({hasText:'Your request was received.'}));
  await shown(customer.getByRole('button',{name:/A new chapter/}));
  await customer.setViewportSize({width:390,height:844});
  assert.equal(await customer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await customer.emulateMedia({reducedMotion:'reduce'});
  await customer.getByRole('button',{name:'New request',exact:true}).click();
  assert.equal(await customer.getByRole('dialog').evaluate(element=>getComputedStyle(element).animationName),'none');
  const box=await customer.getByRole('dialog').boundingBox();assert.ok(box.x>=0 && box.x+box.width<=390,'Modal fits phone viewport');
  await customer.keyboard.press('Escape');
  await customer.goto(origin+'/admin');
  await shown(customer.getByRole('heading',{name:'Back office access required'}));
  assert.equal(await customer.getByRole('heading',{name:'Business requests'}).count(),0);

  const admin=await open('/admin?demoRole=admin');
  await shown(admin.getByRole('heading',{name:'Business requests',exact:true}));
  await shown(admin.getByRole('button',{name:/A new space for the team/}));
  assert.equal(await admin.locator('.ba-request-row').count(),5,'Management sees all demo requests');
  assert.equal(await admin.getByRole('link',{name:'Widget Library',exact:true}).count(),0);
  assert.equal(await admin.getByRole('link',{name:'Analytics',exact:true}).count(),0);

  const requestRoute = '**/__demo/sbx/starter/requests';
  const existingRequest = { id: 'RQ-2001', title: 'Existing request', status: 'active' };
  const confirmedRequest = { id: 'RQ-2002', title: 'Newly confirmed request', status: 'new' };
  const initialList = holdResponse();
  await customer.context().route(requestRoute, async route => {
    if (route.request().method() === 'POST') return route.fulfill({ json: confirmedRequest });
    await initialList.promise;
    return route.fulfill({ json: { items: [existingRequest] } });
  });
  const confirmation = customer.getByRole('status').filter({ hasText: 'Your request was received.' });
  const confirmedRow = customer.getByRole('button', { name: /Newly confirmed request/ });
  try {
    await customer.goto(origin + '/account');
    await shown(customer.getByText('Loading your requests…', { exact: true }));
    await submitRequest(customer, confirmedRequest.title);
    await shown(confirmation);
    initialList.release();
    await shown(customer.getByRole('button', { name: /Existing request/ }));
    assert.equal(await confirmedRow.count(), 1, 'An older initial list preserves the confirmed request');
  } finally {
    initialList.release();
    await customer.context().unroute(requestRoute);
  }

  const retryList = holdResponse();
  const createResponse = holdResponse();
  let listAttempts = 0;
  await customer.context().route(requestRoute, async route => {
    if (route.request().method() === 'POST') {
      await createResponse.promise;
      return route.fulfill({ json: confirmedRequest });
    }
    if (listAttempts++ === 0) return route.fulfill({ status: 503, json: { message: 'Request list temporarily unavailable' } });
    await retryList.promise;
    return route.fulfill({ json: { items: [confirmedRequest, existingRequest] } });
  });
  try {
    await customer.goto(origin + '/account');
    await shown(customer.getByRole('alert'));
    await customer.getByRole('button', { name: 'Try again', exact: true }).click();
    await shown(customer.getByText('Loading your requests…', { exact: true }));
    await submitRequest(customer, confirmedRequest.title);
    retryList.release();
    // The modal excludes background buttons from role queries until creation completes.
    await shown(customer.locator('.ba-request-row').filter({ hasText: confirmedRequest.title }));
    createResponse.release();
    await shown(confirmation);
    assert.equal(await confirmedRow.count(), 1, 'A delayed create response does not duplicate a row already returned by the retry');
    assert.equal(await customer.getByRole('alert').count(), 0);
  } finally {
    retryList.release();
    createResponse.release();
    await customer.context().unroute(requestRoute);
  }

  const oldAccountCreate = holdResponse();
  const newAccountList = holdResponse();
  const newAccountRequest = { id: 'RQ-2003', title: 'New account request', status: 'active' };
  const isCreateRequest = request => request.method() === 'POST' && request.url().endsWith('/__demo/sbx/starter/requests');
  await customer.context().route(requestRoute, async route => {
    const request = route.request();
    if (isCreateRequest(request)) {
      await oldAccountCreate.promise;
      return route.fulfill({ json: confirmedRequest });
    }
    const payload = request.headers().authorization?.split('.')[1];
    if (payload && JSON.parse(Buffer.from(payload, 'base64url')).role === 'admin') {
      await newAccountList.promise;
      return route.fulfill({ json: { items: [newAccountRequest] } });
    }
    return route.continue();
  });
  try {
    await customer.goto(origin + '/account');
    const oldAccountRow = customer.getByRole('button', { name: /A fresh direction for our studio/ });
    await shown(oldAccountRow);
    await Promise.all([
      customer.waitForRequest(isCreateRequest),
      submitRequest(customer, confirmedRequest.title),
    ]);

    const switchAccount = await customer.context().newPage();
    await switchAccount.goto(origin + '/?demoRole=admin');
    await switchAccount.close();
    await shown(customer.getByText('Loading your requests…', { exact: true }));
    assert.equal(await oldAccountRow.count(), 0, 'Previous account rows clear before the new account list arrives');
    assert.equal(await customer.getByRole('dialog').count(), 0, 'Previous account dialog closes when the account changes');

    const oldResponse = customer.waitForResponse(response => isCreateRequest(response.request()));
    oldAccountCreate.release();
    await (await oldResponse).finished();
    newAccountList.release();
    await shown(customer.getByRole('button', { name: /New account request/ }));
    assert.equal(await confirmedRow.count(), 0, 'A create response from the previous account does not enter the new list');
    assert.equal(await confirmation.count(), 0);
  } finally {
    oldAccountCreate.release();
    newAccountList.release();
    await customer.context().unroute(requestRoute);
  }

  // Exercise the real worker and SDK. Keep permission and subscription data local to the test.
  const alerts = await open('/account?demoRole=customer', { width: 390, height: 844 });
  const publicKey = createECDH('prime256v1').generateKeys().toString('base64url');
  const subscription = { endpoint: 'https://fcm.googleapis.com/wp/fixture', keys: { p256dh: publicKey, auth: 'test' } };
  const pushCalls = [];
  await alerts.route('**/api/idp/demo/notifications/push/*', route => {
    const request = route.request(), action = new URL(request.url()).pathname.split('/').pop();
    const body = request.postDataJSON();
    assert.match(request.headers().authorization, /^Bearer /);
    assert.deepEqual(body, { platform: 'web', appId: '127.0.0.1', environment: 'sbx',
      ...(action === 'status' ? {} : { subscription }) });
    pushCalls.push(action);
    return route.fulfill({ json: action === 'status' ? { configured: true, publicKey } : { registered: action === 'register' } });
  });
  await alerts.addInitScript(data => {
    let permission = 'default', current = null;
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async () => permission = 'granted';
    PushManager.prototype.getSubscription = async () => current;
    PushManager.prototype.subscribe = async ({ applicationServerKey }) => current = {
      options: { applicationServerKey: applicationServerKey.buffer },
      toJSON: () => data, unsubscribe: async () => { current = null; return true; },
    };
  }, subscription);
  await alerts.reload();
  await alerts.getByRole('link', { name: 'Inbox', exact: true }).click();
  const enable = alerts.getByRole('button', { name: 'Turn on alerts' });
  await shown(enable);
  assert.equal(await alerts.evaluate(() => Notification.permission), 'default');
  assert.equal(await alerts.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(pushCalls, ['status']);
  await enable.click();
  await alerts.getByRole('button', { name: 'Turn off alerts' }).click();
  await enable.click();
  await shown(alerts.getByRole('button', { name: 'Turn off alerts' }));
  await alerts.getByRole('button', { name: /My account/ }).click();
  await alerts.getByRole('menuitem', { name: 'Log out' }).click();
  await shown(alerts.getByRole('button', { name: 'Sign in' }));
  assert.deepEqual(pushCalls, ['status', 'register', 'unregister', 'status', 'register', 'unregister']);
  console.log('PASS customer inbox, optional browser alerts, opt-out and sign-out cleanup');

  assert.deepEqual(errors,[],'No uncaught browser errors');
  console.log('PASS: visitor/customer/staff boundaries, backend-confirmed creation, failed submission recovery, request ordering, retry and account switches, search/filtering, dialog focus, reduced motion and mobile layout.');
} finally {for(const context of contexts)await context.close();await browser.close();await server.close();}
