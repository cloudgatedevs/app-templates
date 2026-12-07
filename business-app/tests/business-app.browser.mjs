import assert from 'node:assert/strict';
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
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+path);return page;
}
async function shown(locator){await locator.waitFor({state:'visible'});}
try {
  const guest=await open('/?demoRole=guest');
  await shown(guest.getByRole('heading',{name:'A little clarity. A lot of possibility.'}));
  assert.equal(await guest.getByText('Build with AI',{exact:true}).count(),0);
  assert.equal(calls.some(call=>call.route.endsWith('/profile')),false,'Visitor does not request a profile');
  await guest.screenshot({path:'preview-desktop.png',fullPage:true,animations:'disabled'});
  await guest.setViewportSize({width:390,height:844});
  assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await guest.screenshot({path:'preview-mobile.png',fullPage:true,animations:'disabled'});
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
  assert.equal(await customer.locator('.ba-request-row').evaluate(element=>element===document.activeElement),true,'Detail dialog restores focus');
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
  assert.deepEqual(errors,[],'No uncaught browser errors');
  console.log('PASS: visitor/customer/staff boundaries, backend-confirmed creation, failed submission recovery, search/filtering, dialog focus, reduced motion and mobile layout.');
} finally {for(const context of contexts)await context.close();await browser.close();await server.close();}
