import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { note as sample } from '../src/note.js';
import { build, preview } from 'vite';
import { checkCustomerNotifications } from './customer-notifications.mjs';

const manifest = JSON.parse(await readFile('template.json', 'utf8'));
const mobile = manifest.templateType === 'customer-app';
const port = 3203, origin = `http://127.0.0.1:${port}`;
const webAppId = '12345678-1234-1234-1234-123456789abc';
const token = `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify({ sub: '1', exp: Math.floor(Date.now()/1000)+3600 })).toString('base64url')}.test`;
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {}) });
const testRoot = await mkdtemp(join(tmpdir(), 'cloudgate-template-test-'));
const testBuild = { outDir: join(testRoot, 'dist') };
let server;
try {
  // Isolate public checks from both local files and inherited deployment settings.
  for (const key of Object.keys(process.env)) if (key.startsWith("VITE_")) delete process.env[key];
  await build({ logLevel: 'warn', envDir: testRoot, build: testBuild });
  server = await preview({ envDir:testRoot, build:testBuild, preview: { host: '127.0.0.1', port, strictPort: true } });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const note = page.locator('main article');
  const title = note.getByRole('heading', { level: 1, name: sample.title, exact: true });
  const brand = page.getByRole('link', { name: 'Field Notes', exact: true });
  const profile = page.getByRole('link', { name: 'Profile', exact: true });
  const install = page.getByRole('heading', { name: 'Install Field Notes', exact: true });
  for (const [size,width,height] of [['desktop',1440,1000],['tablet',768,1000],['mobile',390,844],['small',320,740]]) {
    await page.setViewportSize({ width,height }); await page.goto(origin);
    await title.waitFor();
    assert.deepEqual(await note.locator('p:not(.activity)').allTextContents(), sample.paragraphs);
    await note.locator('img').evaluate(image => image.decode());
    assert.equal(await note.count(), 1, size + ' displays one inline note');
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), size + ' fits the viewport');
    if (process.env.CLOUDGATE_CAPTURE_PREVIEWS === 'true' && (size === 'desktop' || size === 'mobile')) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: 'preview-' + size + '.png', animations: 'disabled' });
    }
  }
  assert.equal(await brand.getAttribute('href'), '#note');
  assert.equal(await profile.getAttribute('href'), '#account');
  await profile.click();
  await install.waitFor();
  assert.equal(page.url(), origin + '/#account');
  await title.waitFor({ state: 'hidden' });
  await brand.click();
  await title.waitFor();
  assert.equal(page.url(), origin + '/#note');
  await install.waitFor({ state: 'hidden' });
  await page.goBack();
  await install.waitFor();
  assert.equal(page.url(), origin + '/#account');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.reload();
  await install.waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.goto(origin + '/offline-check');
  assert.match(await page.textContent('body'), /offline/);
  await page.context().setOffline(false);
  await page.goto(origin);
  await page.getByRole('link',{name:'Cloudgate owner access',exact:true}).click(); await page.waitForURL(origin+'/backoffice'); assert.match(await page.textContent('body'),/Connect this website/);
  assert.deepEqual(errors,[]); await page.close();
  await new Promise(resolve=>server.httpServer.close(resolve)); server=null;

  const env = { MODE:'production',PROD:true,DEV:false,BASE_URL:'/',VITE_IDP_BASE_URL:'https://hub.example.invalid',VITE_IDP_API_URL:'https://api.example.invalid',VITE_IDP_TENANCY_NAME:'qa',VITE_CLOUDGATE_WEB_APP_ID:webAppId,VITE_CLOUDGATE_API_ENV:'sbx',VITE_CLOUDGATE_API_URL:'https://api.example.invalid' };
  const configuredKeys = Object.keys(env).filter(key => key.startsWith('VITE_'));
  for (const key of configuredKeys) process.env[key] = env[key];
  await build({ logLevel:'warn', envDir:testRoot, build:testBuild });
  for (const key of configuredKeys) delete process.env[key];
  server = await preview({ envDir:testRoot, build:testBuild, preview:{host:'127.0.0.1',port,strictPort:true} });
  await checkCustomerNotifications(browser, origin, token);
  const context = await browser.newContext({ serviceWorkers:'block', viewport:{width:390,height:844} });
  let owner = false, linked = false, toolReads = 0, builderOpens = 0;
  const messages = [{id:'1',senderPersonId:0,content:'How can I help?'}];
  await context.route('https://api.example.invalid/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    const reply = value => route.fulfill({contentType:'application/json',body:JSON.stringify(value)});
    if (pathname.endsWith('/Logout')) return reply({});
    assert.equal(route.request().headers().authorization,`Bearer ${token}`);
    if (pathname.endsWith('/profile')) return reply({id:1,name:'Alex',email:'alex@example.invalid',rolePermissions:owner?['backoffice.access','backoffice.developer.access','backoffice.agents.access'].map(key=>({key,value:'true'})):[]});
    toolReads++;
    if (pathname.endsWith('/cloudgate-link/start')) return reply({code:'x'.repeat(43),expiresAt:new Date(Date.now()+300000).toISOString(),authorizationUrl:'https://hub.example.invalid/account-link'});
    if (pathname.endsWith('/cloudgate-link/complete')) linked = true;
    if (pathname.includes('/cloudgate-link')) return reply({linked,available:linked,displayName:'Alex Cloudgate'});
    if (pathname.endsWith('/notifications/socket-ticket')) return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({code:'unavailable'})});
    if (pathname.endsWith('/developer-workspace/sdk-status')) { assert.equal(new URL(route.request().url()).searchParams.get('sdkPackage'),'@cloudgatedevs/cloudgate-app');return reply({updateAvailable:false}); }
    if (pathname.endsWith('/agents/overview')) return linked ? reply({canChat:true,canApprove:true,myPersonId:1,agents:[{id:'agent-1',name:'Helper',chatConversationId:'chat-1'}]}) : route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'agents-link-required'})});
    if (pathname.endsWith('/agents/attention') || pathname.includes('/agents/watch/')) return reply({items:[]});
    if (pathname.endsWith('/agents/chat/read')) return reply({});
    if (pathname.endsWith('/agents/chat/messages')) return reply({items:messages,streams:[]});
    if (pathname.endsWith('/agents/chat/send')) { const content = route.request().postDataJSON().content; const message={id:'2',senderPersonId:1,content};messages.push(message);return reply(message); }
    if (pathname.endsWith('/developer-workspace')) { builderOpens++;assert.equal(route.request().postDataJSON().sdkPackage,'@cloudgatedevs/cloudgate-app');return reply({frameUrl:`https://hub.example.invalid/developer#code=test&parent=${encodeURIComponent(origin)}`,controllerPath:'*'}); }
    throw new Error(`Unexpected platform call ${pathname}`);
  });
  await context.route('https://hub.example.invalid/**', route => route.fulfill({contentType:'text/html',body:route.request().url().includes('/developer')?`<h1>Builder test workspace</h1><script>parent.postMessage({source:'cloudgate-developer',type:'ready'},${JSON.stringify(origin)});addEventListener('message',e=>{if(e.origin===${JSON.stringify(origin)}&&e.data.type==='end')parent.postMessage({source:'cloudgate-developer',type:'ended'},e.origin)})</script>`:'<h1>Hosted sign-in test</h1>'}));
  const userPage = await context.newPage(); userPage.on('pageerror', error => errors.push(error.message));
  await userPage.goto(origin); assert.equal(await userPage.locator('[aria-label="Website owner tools"]').count(),0); assert.equal(toolReads,0);
  await userPage.goto(origin+'/backoffice'); await userPage.getByRole('button',{name:'Sign in',exact:true}).click();
  await userPage.waitForURL('https://hub.example.invalid/**'); assert.equal(new URL(userPage.url()).searchParams.get('returnUrl'),origin+'/backoffice');
  // Exercise the real SDK callback consumer, without a live tenant or real credentials.
  await userPage.goto(`${origin}/backoffice?access_token=${token}&expires_in=3600`);
  await userPage.getByRole('alert').filter({hasText:'does not have owner tools'}).waitFor();
  await userPage.goto(origin); assert.equal(await userPage.locator('[aria-label="Website owner tools"]').count(),0); assert.equal(toolReads,0);
  owner = true; await userPage.getByRole('link',{name:'Cloudgate owner access',exact:true}).click(); await userPage.waitForURL(origin+'/');
  const ownerBar = userPage.getByRole('complementary',{name:'Website owner tools'});
  await ownerBar.waitFor();
  await userPage.getByRole('link',{name:'Cloudgate owner access',exact:true}).click();
  await userPage.waitForURL(origin+'/'); await ownerBar.waitFor();
  assert.equal(await ownerBar.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(25, 26, 36)');
  await userPage.getByRole('button',{name:'Download Metrics app',exact:true}).click();
  const qr = userPage.getByRole('dialog',{name:'Get agent alerts on your phone'});
  await qr.getByRole('img',{name:/QR code/}).waitFor();
  await userPage.keyboard.press('Escape');
  await userPage.getByRole('button',{name:'My account: Alex',exact:true}).click();
  await userPage.getByRole('menuitem',{name:'Cloudgate connection'}).click();
  await userPage.getByRole('button',{name:'Connect Cloudgate',exact:true}).click();
  await userPage.getByText('Connected as Alex Cloudgate.',{exact:true}).waitFor();
  await userPage.getByRole('button',{name:'Close dialog',exact:true}).click();
  await userPage.getByRole('button',{name:'Helper',exact:true}).click();
  await userPage.getByText('How can I help?',{exact:true}).waitFor();
  await userPage.getByLabel('Message',{exact:true}).fill('Help me build this app'); await userPage.getByRole('button',{name:'Send',exact:true}).click();
  await userPage.getByText('Help me build this app',{exact:true}).waitFor();
  await userPage.getByRole('button',{name:'Close chat',exact:true}).click();
  await userPage.getByRole('button',{name:'Build with AI',exact:true}).click();
  await userPage.frameLocator('iframe').getByRole('heading',{name:'Builder test workspace'}).waitFor();
  await userPage.getByRole('button',{name:'Minimize developer workspace'}).click();
  await userPage.getByRole('dialog',{name:'Developer workspace',exact:true}).waitFor({state:'hidden'}); assert.equal(builderOpens,1);
  assert.ok(await userPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Owner controls fit the mobile template');
  assert.equal(await ownerBar.getByRole('button',{name:'Developer workspace',exact:true}).isVisible(),true);
  if (mobile) {
    const profileLink = await userPage.getByRole('link', { name: 'Profile', exact: true }).boundingBox();
    const tools = await ownerBar.boundingBox();
    assert.ok(profileLink && tools && profileLink.y + profileLink.height <= tools.y + 1, 'Profile stays above owner controls');
  }
  await userPage.screenshot({path:join(testRoot,'owner-tools.png'),animations:'disabled'});
  await userPage.getByRole('button',{name:'My account: Alex',exact:true}).click();
  await userPage.getByRole('menuitem',{name:'Sign out',exact:true}).click(); await ownerBar.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]); await context.close();
  console.log(`PASS ${manifest.name}: responsive previews, public/customer/owner access, login return, account linking, agents and builder${mobile?', PWA offline fallback':''}`);
} finally {
  await browser.close(); if(server) await new Promise(resolve=>server.httpServer.close(resolve));
}
