import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const root = new URL('../', import.meta.url);
test('SSO entries match independently installable template folders', async () => {
  const catalog = JSON.parse(await readFile(new URL('templates.json', root)));
  assert.equal(new Set(catalog.templates.map(t => t.id)).size, catalog.templates.length);
  for (const id of ['sso-server', 'sso-public']) {
    const entry = catalog.templates.find(t => t.id === id);
    assert.deepEqual(entry, JSON.parse(await readFile(new URL(`${id}/template.json`, root))));
    const pkg = JSON.parse(await readFile(new URL(`${id}/package.json`, root)));
    assert.ok(pkg.scripts.dev && pkg.scripts.build && pkg.scripts.test);
    assert.ok(pkg.dependencies['openid-client']);
    assert.ok(await readFile(new URL(`${id}/package-lock.json`, root)));
    assert.ok(await readFile(new URL(`${id}/.env.example`, root)));
    assert.equal(entry.demoUrl, '');
  }
});
test('unconfigured server starts but cannot begin authentication', async () => {
  const child = spawn(process.execPath, ['server.mjs'], { cwd: new URL('sso-server/', root),
    env: { ...process.env, PORT: '33140', HOST: '127.0.0.1', OIDC_CLIENT_ID: '', OIDC_CLIENT_SECRET: '', APP_ORIGIN: '', TLS_CERT: '', TLS_KEY: '', TRUST_PROXY_HOPS: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(child, 'exit');
  try {
    let response;
    for (let i = 0; i < 50; i++) {
      try { response = await fetch('http://127.0.0.1:33140'); break; } catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    assert.equal(response?.status, 200);
    assert.match(await response.text(), /Setup required/);
    const login = await fetch('http://127.0.0.1:33140/login', { redirect: 'manual' });
    assert.equal(login.status, 503);
    assert.equal(login.headers.get('location'), null);
    for (const asset of ['/styles.css', '/cloudgate.svg', '/fonts/Manrope-variable.ttf', '/icons/shield-check.svg', '/favicon.png']) {
      const response = await fetch('http://127.0.0.1:33140' + asset);
      assert.equal(response.status, 200, asset + ' is available before configuration');
      assert.match(response.headers.get('content-security-policy'), /style-src 'self'; font-src 'self'/);
    }
    for (const privatePath of ['/server.mjs', '/.env', '/ui.mjs']) {
      const response = await fetch('http://127.0.0.1:33140' + privatePath);
      assert.equal(response.status, 503);
      assert.match(await response.text(), /Setup required/);
    }
  } finally { child.kill(); await exited; }
});
