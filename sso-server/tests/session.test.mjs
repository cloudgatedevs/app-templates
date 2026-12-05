import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { reuseSession } from '../session.mjs';

test('login reuses only a current server session and otherwise starts authorization', async () => {
  const app = express();
  let login, starts = 0;
  app.use((req, res, next) => { req.session = { login }; next(); });
  app.get('/login', reuseSession, (req, res) => {
    assert.equal(req.session.login, undefined);
    starts++; res.redirect('https://provider.example/authorize');
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.on('listening', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/login`;
    login = { expiresAt: Date.now()+60000 };
    assert.equal((await fetch(url, {redirect:'manual'})).headers.get('location'), '/');
    assert.equal(starts, 0);
    for (login of [{expiresAt:Date.now()-1}, undefined]) {
      assert.equal((await fetch(url, {redirect:'manual'})).headers.get('location'), 'https://provider.example/authorize');
    }
    assert.equal(starts, 2);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
