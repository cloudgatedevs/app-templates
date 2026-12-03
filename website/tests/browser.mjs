import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const manifest = JSON.parse(await readFile('template.json', 'utf8'));
const mobile = manifest.templateType === 'customer-app';
const port = mobile ? 3201 : 3202, origin = `http://127.0.0.1:${port}`;
const webAppId = '12345678-1234-1234-1234-123456789abc';
const token = `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify({ sub: '1', exp: Math.floor(Date.now()/1000)+3600 })).toString('base64url')}.test`;
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {}) });
let server;
try {
  await build({ logLevel: 'warn' });
  server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } });
  const page = await browser.newPage();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  for (const [size, width, height] of [['desktop',1440,1000],['mobile',390,844]]) {
    await page.setViewportSize({ width, height }); await page.goto(origin);
    await page.locator('h1').waitFor();
    const layout = await page.locator(mobile ? '.quick-grid' : '.work-grid').evaluate(node => { const style = getComputedStyle(node); return { display: style.display, columns: style.gridTemplateColumns.split(' ').length }; });
    assert.equal(layout.display, 'grid', `${size}: Tailwind component layout is applied`);
    assert.equal(layout.columns, size === 'mobile' ? 1 : mobile ? 3 : 2, `${size}: responsive grid columns`);
    assert.equal(await page.locator('.preview-note').evaluate(node => getComputedStyle(node).color), mobile ? 'rgba(34, 60, 53, 0.6)' : 'rgba(41, 40, 36, 0.6)', 'Tailwind theme utility is emitted from JSX');
    assert.equal(await page.locator('[aria-label="Website owner tools"]').count(),0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${size}: no horizontal overflow`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path:`preview-${size}.png`, animations:'disabled'});
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (mobile) {
    await page.getByRole('link',{name:'Explore',exact:true}).click();
    await page.getByRole('button',{name:'Learning',exact:true}).click();
    assert.equal(await page.locator('.experience').count(),1);
    await page.locator('.experience').click(); await page.getByRole('dialog').waitFor();
    assert.notEqual(await page.getByRole('dialog').evaluate(node => getComputedStyle(node).animationName), 'none');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('.experience').evaluate(node => node === document.activeElement), true, 'Closing a story restores focus');
    await page.getByRole('link',{name:'Skip to content'}).focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('h1').filter({hasText:'Page not found'}).count(),0);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.context().setOffline(true); await page.goto(origin+'/offline-check');
    assert.match(await page.textContent('body'), /offline|connection/i);
    await page.context().setOffline(false);
  } else {
    await page.getByRole('button',{name:'Menu',exact:false}).click();
    await page.getByRole('link',{name:'The studio',exact:true}).press('Escape');
    assert.equal(await page.getByRole('button',{name:'Menu',exact:false}).evaluate(node => node === document.activeElement), true, 'Escape restores focus to the mobile menu toggle');
    await page.getByRole('button',{name:'Read about The quiet kind'}).click();
    assert.match(await page.locator('.project-detail').textContent(),/sample project/);
    assert.notEqual(await page.getByRole('dialog').evaluate(node => getComputedStyle(node).animationName), 'none');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.getByRole('button',{name:'Read about The quiet kind'}).evaluate(node => node === document.activeElement), true, 'Closing a case study restores focus');
    await page.getByLabel('Your name').fill('Test Visitor'); await page.getByLabel('Email address').fill('visitor@example.invalid'); await page.getByLabel('What are you thinking?').fill('A test inquiry');
    await page.getByRole('button',{name:'Start a conversation'}).click();
    assert.match(await page.getByRole('status').textContent(), /not connected/);
  }
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.goto(origin);
  await page.getByRole('button',{name:mobile ? 'Read A little space to breathe' : 'Read about The quiet kind', exact:true}).click();
  assert.equal(await page.getByRole('dialog').evaluate(node => getComputedStyle(node).animationName), 'none', 'Reduced-motion preference disables modal animation');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.waitForFunction(() => document.body.style.overflow === '');
  await page.goto(origin+'/backoffice'); assert.match(await page.textContent('body'),/Connect this website/);
  assert.deepEqual(errors,[]); await page.close();
  await new Promise(resolve => server.httpServer.close(resolve)); server = null;
  const env = { MODE:'production',PROD:true,DEV:false,BASE_URL:'/',VITE_IDP_BASE_URL:'https://hub.example.invalid',VITE_IDP_API_URL:'https://api.example.invalid',VITE_IDP_TENANCY_NAME:'qa',VITE_CLOUDGATE_WEB_APP_ID:webAppId,VITE_CLOUDGATE_API_ENV:'sbx',VITE_CLOUDGATE_API_URL:'https://api.example.invalid' };
  const configuredKeys = Object.keys(env).filter(key => key.startsWith('VITE_'));
  for (const key of configuredKeys) process.env[key] = env[key];
  await build({ logLevel:'warn' });
  for (const key of configuredKeys) delete process.env[key];
  server = await preview({ preview:{host:'127.0.0.1',port,strictPort:true} });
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
  owner = true; await userPage.goto(origin+'/backoffice'); await userPage.waitForURL(origin+'/');
  const ownerBar = userPage.getByRole('complementary',{name:'Website owner tools'});
  await ownerBar.waitFor();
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
  await userPage.screenshot({path:'preview-owner.png',animations:'disabled'});
  await userPage.getByRole('button',{name:'My account: Alex',exact:true}).click();
  await userPage.getByRole('menuitem',{name:'Sign out',exact:true}).click(); await ownerBar.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]); await context.close();
  console.log(`PASS ${manifest.name}: responsive previews, public/customer/owner access, login return, account linking, agents and builder${mobile?', PWA offline fallback':''}`);
} finally {
  await browser.close(); if(server) await new Promise(resolve=>server.httpServer.close(resolve));
}
