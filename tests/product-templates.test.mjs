import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('product starters and integration examples have distinct, independently usable catalog entries',async()=>{
  const {templates}=JSON.parse(await readFile(new URL('templates.json',root)));
  assert.equal(new Set(templates.map(t=>t.id)).size,templates.length);
  const products = templates.filter(t => t.starterKind === 'template');
  assert.deepEqual(products.map(t => t.id).sort(), ['business-app','customer-app','flutter-app','react-template','website']);
  assert.deepEqual([...new Set(products.map(t => t.templateType))].sort(), ['business-app','business-workspace','customer-app','website']);
  for(const entry of templates){
    assert.deepEqual(entry,JSON.parse(await readFile(new URL(`${entry.folder}/template.json`,root))));
    const pkg=JSON.parse(await readFile(new URL(`${entry.folder}/package.json`,root)));
    const lock=JSON.parse(await readFile(new URL(`${entry.folder}/package-lock.json`,root)));
    assert.equal(pkg.name,lock.name);
    assert.ok(pkg.scripts.build && pkg.scripts.dev && pkg.scripts.test);
    if (entry.starterKind === 'template') {
      assert.equal(entry.configSetup.kind, 'vite-env');
      assert.equal(entry.version, pkg.version);
      assert.equal(pkg.version, lock.version);
      assert.ok(pkg.scripts['build:dev']);
      await access(new URL(`${entry.folder}/.env.example`, root));
    }
    if (entry.id === 'flutter-app') {
      assert.equal(entry.framework, 'Flutter');
      assert.equal(entry.folder, 'flutter');
      assert.equal(pkg.cloudgate.framework, 'flutter-web');
      for (const file of ['pubspec.yaml', 'example/pubspec.lock', 'example/lib/main.dart', 'scripts/web.mjs']) {
        await access(new URL('flutter/' + file, root));
      }
    } else await access(new URL(`${entry.folder}/tailwind.config.js`,root));
    for(const size of ['desktop','mobile'])await access(new URL(`${entry.folder}/preview-${size}.png`,root));
    if(entry.starterKind==='integration'){assert.equal(entry.templateGroup,'integrations');assert.equal(entry.templateType,'');}
    if(entry.templateGroup==='business')assert.equal(entry.sdkPackage,'@cloudgatedevs/cloudgate-client-react');
  }
  assert.equal(templates.find(t=>t.id==='react-template').appSettings.enable_public_website,'false');
  assert.equal(templates.find(t=>t.id==='business-app').appSettings.enable_public_website,'true');
  assert.equal(templates.find(t=>t.id==='business-app').adminPath,'/admin');
});

test('all five product starters use the SDK worker and the correct locked SDK', async () => {
  const { templates } = JSON.parse(await readFile(new URL('templates.json', root)));
  const apps = templates.filter(t => t.tags.includes('web-push'));
  assert.deepEqual(apps.map(t => t.id).sort(), ['business-app','customer-app','flutter-app','react-template','website']);
  assert.deepEqual(apps.filter(t => t.tags.includes('pwa')).map(t => t.id).sort(), ['customer-app', 'flutter-app']);
  for (const app of apps) {
    const dir = new URL(app.folder + '/', root);
    const flutter = app.framework === 'Flutter';
    const build = await readFile(new URL(flutter ? 'scripts/web.mjs' : 'vite.config.js', dir), 'utf8');
    assert.ok(build.includes(flutter ? 'webPushWorkerSource(' : 'webPushWorkerPlugin('));
    const source = await readFile(new URL(flutter ? 'browser/client.js' : 'src/services/cloudgate.js', dir), 'utf8');
    assert.match(source, /webPush:\s/);
    const lock = JSON.parse(await readFile(new URL('package-lock.json', dir)));
    const sdk = lock.packages['node_modules/' + app.sdkPackage];
    assert.equal(sdk.version, app.templateGroup === 'business' ? '0.3.1' : '0.2.1');
    assert.ok(sdk.resolved.startsWith('https://registry.npmjs.org/' + app.sdkPackage + '/-/'));
    assert.match(sdk.integrity, /^sha512-/);
    const web = new URL(flutter ? 'example/web/' : 'public/', dir);
    await assert.rejects(access(new URL('sw.js', web)), { code: 'ENOENT' });
    await assert.rejects(access(new URL(flutter ? 'browser/webPush.js' : 'src/services/webPush.js', dir)), { code: 'ENOENT' });
    if (!app.tags.includes('pwa')) continue;
    const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', web)));
    assert.equal(manifest.display, 'standalone');
    for (const icon of manifest.icons) await access(new URL(icon.src.replace(/^\//, ''), web));
    if (!flutter) await access(new URL('offline.html', web));
  }
});
