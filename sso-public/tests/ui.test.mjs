import test from 'node:test';
import assert from 'node:assert/strict';
import { renderApp, renderDocument } from '../ui.mjs';

test('setup and loading states cannot start authentication', () => {
  for (const kind of ['public', 'server']) for (const state of ['setup', 'loading', 'redirecting']) {
    const html = renderApp({ kind, state });
    assert.match(html, /id="login"[^>]*disabled/);
    assert.doesNotMatch(html, /href="\/login"/);
    assert.doesNotMatch(html, /id="logout"|action="\/logout"/);
  }
});
test('account claims are escaped and tokens are never rendered', () => {
  const html = renderApp({ kind: 'server', state: 'success',
    user: { name: '<img src=x onerror=alert(1)>', email: 'a&b@example.test' },
    account: { issuer: 'https://issuer.example', subject: '<script>unsafe</script>' },
    csrf: 'test-csrf', tokens: { access_token: 'NEVER-DISPLAY-TOKEN' } });
  assert.doesNotMatch(html, /<script>|onerror=alert\(1\)>|NEVER-DISPLAY-TOKEN/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /a&amp;b@example.test/);
  assert.match(html, /method="post" action="\/validate"/);
  assert.match(html, /method="post" action="\/logout"/);
  assert.equal((html.match(/name="csrf" value="test-csrf"/g) || []).length, 2);
  assert.match(html, /<details[^>]*><summary>Connection details/);
});
test('failure and expired-session states offer recovery without a false signed-in status', () => {
  for (const state of ['error', 'inactive', 'signedout']) {
    const html = renderApp({ kind: 'server', state });
    assert.match(html, /href="\/login"/);
    assert.doesNotMatch(html, /Account status|<pre/);
  }
});
test('server document works without executable scripts or inline styles', () => {
  const html = renderDocument({ state: 'ready' });
  assert.match(html, /<html lang="en">/);
  assert.match(html, /href="\/styles.css"/);
  assert.doesNotMatch(html, /<script|<style| style=| onclick=/);
});
