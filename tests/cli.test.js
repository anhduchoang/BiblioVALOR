import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, resolvePath, makeServer } from '../bin/bibliovalor.js';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('cli: reads options', () => {
  assert.deepEqual(parseArgs([]), { port: 8080, host: '127.0.0.1', open: false, help: false });
  assert.equal(parseArgs(['--port', '9000', '--open']).port, 9000);
  assert.equal(parseArgs(['--port=0']).port, 0);
  assert.throws(() => parseArgs(['--port', 'x']));
});

test('cli: never serves files outside the package', () => {
  assert.equal(resolvePath('/', root), resolve(root, 'index.html'));
  assert.equal(resolvePath('/../../etc/passwd', root), null);
  assert.equal(resolvePath('/%2e%2e/%2e%2e/etc/passwd', root), null);
  assert.equal(resolvePath('/src/../index.html', root), resolve(root, 'index.html'));
});

test('cli: serves the app and its modules', async () => {
  const server = makeServer(root);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /BiblioVALOR/);
    const mod = await fetch(base + '/src/ui/app.js');
    assert.match(mod.headers.get('content-type'), /javascript/);
    assert.equal((await fetch(base + '/no-such-file.js')).status, 404);
  } finally {
    server.close();
  }
});
