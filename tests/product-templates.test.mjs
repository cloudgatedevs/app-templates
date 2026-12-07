import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('product starters and integration examples have distinct, independently usable catalog entries',async()=>{
  const {templates}=JSON.parse(await readFile(new URL('templates.json',root)));
  assert.equal(new Set(templates.map(t=>t.id)).size,templates.length);
  assert.deepEqual(templates.filter(t=>t.starterKind==='template').map(t=>t.templateType).sort(),['business-app','business-workspace','customer-app','website']);
  for(const entry of templates){
    assert.deepEqual(entry,JSON.parse(await readFile(new URL(`${entry.folder}/template.json`,root))));
    const pkg=JSON.parse(await readFile(new URL(`${entry.folder}/package.json`,root)));
    const lock=JSON.parse(await readFile(new URL(`${entry.folder}/package-lock.json`,root)));
    assert.equal(pkg.name,lock.name);
    assert.ok(pkg.scripts.build && pkg.scripts.dev && pkg.scripts.test);
    await access(new URL(`${entry.folder}/tailwind.config.js`,root));
    for(const size of ['desktop','mobile'])await access(new URL(`${entry.folder}/preview-${size}.png`,root));
    if(entry.starterKind==='integration'){assert.equal(entry.templateGroup,'integrations');assert.equal(entry.templateType,'');}
    if(entry.templateGroup==='business')assert.equal(entry.sdkPackage,'@cloudgatedevs/cloudgate-client-react');
  }
  assert.equal(templates.find(t=>t.id==='react-template').appSettings.enable_public_website,'false');
  assert.equal(templates.find(t=>t.id==='business-app').appSettings.enable_public_website,'true');
  assert.equal(templates.find(t=>t.id==='business-app').adminPath,'/admin');
});
