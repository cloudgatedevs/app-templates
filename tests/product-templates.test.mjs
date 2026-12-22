import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('product starters and integration examples have distinct, independently usable catalog entries',async()=>{
  const {templates}=JSON.parse(await readFile(new URL('templates.json',root)));
  assert.equal(new Set(templates.map(t=>t.id)).size,templates.length);
  const products = templates.filter(t => t.starterKind === 'template');
  assert.deepEqual(products.map(t => t.id).sort(), ['business-app','customer-app','field-notes','react-template','website']);
  assert.deepEqual([...new Set(products.map(t => t.templateType))].sort(), ['business-app','business-workspace','customer-app','website']);
  for(const entry of templates){
    assert.deepEqual(entry,JSON.parse(await readFile(new URL(`${entry.folder}/template.json`,root))));
    const pkg=JSON.parse(await readFile(new URL(`${entry.folder}/package.json`,root)));
    const lock=JSON.parse(await readFile(new URL(`${entry.folder}/package-lock.json`,root)));
    assert.equal(pkg.name,lock.name);
    assert.ok(pkg.scripts.build && pkg.scripts.dev && pkg.scripts.test);
    if (entry.starterKind === 'template') {
      assert.equal(entry.configSetup.kind, 'vite-env');
      assert.ok(pkg.scripts['build:dev']);
      await access(new URL(`${entry.folder}/.env.example`, root));
    }
    await access(new URL(`${entry.folder}/tailwind.config.js`,root));
    for(const size of ['desktop','mobile'])await access(new URL(`${entry.folder}/preview-${size}.png`,root));
    if(entry.starterKind==='integration'){assert.equal(entry.templateGroup,'integrations');assert.equal(entry.templateType,'');}
    if(entry.templateGroup==='business')assert.equal(entry.sdkPackage,'@cloudgatedevs/cloudgate-client-react');
  }
  assert.equal(templates.find(t=>t.id==='react-template').appSettings.enable_public_website,'false');
  assert.equal(templates.find(t=>t.id==='business-app').appSettings.enable_public_website,'true');
  assert.equal(templates.find(t=>t.id==='business-app').adminPath,'/admin');
});

test('the installable starters ship the same standalone Web Push adapter', async () => {
  const { templates } = JSON.parse(await readFile(new URL('templates.json', root)));
  const apps = templates.filter(t => t.tags.includes('web-push'));
  assert.deepEqual(apps.map(t => t.id).sort(), ['customer-app', 'field-notes']);
  const adapter = await readFile(new URL('customer-app/src/services/webPush.js', root), 'utf8');
  for (const app of apps) {
    const dir = new URL(app.folder + '/', root);
    assert.ok(app.tags.includes('pwa'));
    assert.equal(app.sdkPackage, '@cloudgatedevs/cloudgate-app');
    const manifest = JSON.parse(await readFile(new URL('public/manifest.webmanifest', dir)));
    assert.equal(manifest.display, 'standalone');
    for (const icon of manifest.icons) await access(new URL('public/' + icon.src.replace(/^\//, ''), dir));
    await access(new URL('public/sw.js', dir));
    await access(new URL('public/offline.html', dir));
    const copy = await readFile(new URL('src/services/webPush.js', dir), 'utf8');
    assert.equal(copy.replaceAll('\r\n', '\n'), adapter.replaceAll('\r\n', '\n'));
  }
});
