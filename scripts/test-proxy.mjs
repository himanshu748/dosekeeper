import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const serverPath = fileURLToPath(new URL('../web/server.mjs', import.meta.url));

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

function request(port, path, options = {}, body = '') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, ...options }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { data += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    req.setTimeout(12000, () => req.destroy(new Error('test request timed out')));
    req.end(body);
  });
}

test('proxy isolates upstream failures and continues serving the dashboard', { timeout: 35000 }, async (t) => {
  const upstream = http.createServer((req, res) => {
    if (req.url === '/api/stall-before-headers') return;
    if (req.url === '/api/stall-after-headers') {
      res.writeHead(200);
      res.write('{"pump":');
      return;
    }
    if (req.url === '/api/disconnect') {
      res.writeHead(200);
      res.write('{"pump":');
      setImmediate(() => res.destroy());
      return;
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      res.writeHead(201);
      res.end(JSON.stringify({ method: req.method, path: req.url, body }));
    });
  });
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const upstreamPort = await listen(upstream);
  const reservation = http.createServer();
  const port = await listen(reservation);
  await new Promise((resolve) => reservation.close(resolve));
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: String(port), QNX_URL: `http://127.0.0.1:${upstreamPort}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const exited = once(child, 'exit');
  t.after(async () => { child.kill(); await exited; });
  await Promise.race([
    once(child.stdout, 'data'),
    exited.then(() => { throw new Error(`Proxy exited before startup: ${stderr}`); }),
  ]);

  async function assertHealthy() {
    assert.equal(child.exitCode, null, stderr);
    const response = await request(port, '/');
    assert.equal(response.status, 200);
    assert.match(response.body, /DoseKeeper/);
    const api = await request(port, '/api/control?test=1', { method: 'POST' }, 'start 360 6');
    assert.equal(api.status, 201);
    assert.equal(api.headers['cache-control'], 'no-store');
    assert.deepEqual(JSON.parse(api.body), {
      method: 'POST', path: '/api/control?test=1', body: 'start 360 6',
    });
  }

  await assertHealthy();
  const evidence = await request(port, '/evidence.html');
  assert.equal(evidence.status, 200);
  assert.match(evidence.body, /archived written notes, not a live replay/);
  for (const doc of ['README.md', 'PROOF.md']) {
    assert.ok(evidence.body.includes(`href="https://github.com/himanshu748/dosekeeper/blob/main/${doc}"`));
  }
  assert.deepEqual([...evidence.body.matchAll(/<h3><span>\d\. ([^<]+)<\/span><span class="pill">(\d+ ms) \(KVM\)<\/span><\/h3>/g)]
    .map(([, fault, time]) => [fault, time]), [
    ['Controller Crash', '18 ms'], ['Controller Hang', '63 ms'], ['CPU Starvation', '12 ms'],
  ]);
  await t.test('a timeout after response headers aborts only that response', async () => {
    await assert.rejects(request(port, '/api/stall-after-headers'), { code: 'ECONNRESET' });
    await assertHealthy();
  });
  await t.test('a mid-response disconnect aborts only that response', async () => {
    await assert.rejects(request(port, '/api/disconnect'), { code: 'ECONNRESET' });
    await assertHealthy();
  });
  await t.test('a timeout before response headers returns JSON 502', async () => {
    const response = await request(port, '/api/stall-before-headers');
    assert.equal(response.status, 502);
    assert.deepEqual(JSON.parse(response.body), { ok: false, error: 'QNX target unreachable: timeout' });
    await assertHealthy();
  });
  await t.test('a refused connection returns JSON 502', async () => {
    upstream.closeAllConnections();
    await new Promise((resolve) => upstream.close(resolve));
    const response = await request(port, '/api/status');
    assert.equal(response.status, 502);
    assert.match(JSON.parse(response.body).error, /QNX target unreachable: connect ECONNREFUSED/);
    assert.equal((await request(port, '/')).status, 200);
  });
  assert.equal(stderr, '');
});
