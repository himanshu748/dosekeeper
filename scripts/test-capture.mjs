import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./capture-run.sh', import.meta.url));

// Test double for the QNX gateway. It is never presented as QNX evidence.
async function mockGateway(sysname) {
  const posts = [];
  let statusCalls = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') posts.push(url.pathname + url.search);
    if (url.pathname === '/api/status') statusCalls += 1;
    const state = posts.length >= 5 && statusCalls > 8 ? 'DONE' : 'RUNNING';
    res.setHeader('Content-Type', 'application/json');
    res.end(url.pathname === '/api/status'
      ? JSON.stringify({ os: { sysname, release: '8.0.0' }, pump: { state, generation: posts.length } })
      : '{"ok":true}');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, posts, api: `http://127.0.0.1:${server.address().port}/api` };
}

function runCapture(api, out, vmDir) {
  return new Promise((resolve) => {
    const child = spawn('bash', [script, out], {
      env: { ...process.env, DOSEKEEPER_API: api, CAPTURE_SLEEP: 'true', CAPTURE_DONE_TIMEOUT: '20', VM_DIR: vmDir },
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => resolve({ code, stderr }));
  });
}

test('capture-run.sh records every step from a QNX-reporting gateway', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dk-capture-'));
  const gw = await mockGateway('QNX');
  t.after(() => { gw.server.close(); rmSync(dir, { recursive: true, force: true }); });
  const out = join(dir, 'run');
  const { code, stderr } = await runCapture(gw.api, out, dir);
  assert.equal(code, 0, stderr);
  assert.deepEqual(gw.posts, ['/api/start?rate=360&vtbi=2', '/api/fault/kill', '/api/fault/hang', '/api/load?mode=rogue', '/api/load?mode=budgeted']);
  const files = readdirSync(out).sort();
  for (const f of ['01-before.json', '02-running.json', '03-after-kill.json', '04-after-hang.json', '05-after-rogue.json', '06-after-budgeted.json', '07-final.json', 'meta.txt', 'timeline.tsv', 'actions.log']) {
    assert.ok(files.includes(f), `missing ${f}`);
  }
  assert.match(readFileSync(join(out, 'meta.txt'), 'utf8'), /final_state: DONE/);
});

test('capture-run.sh refuses a gateway that does not report QNX', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dk-capture-'));
  const gw = await mockGateway('Linux');
  t.after(() => { gw.server.close(); rmSync(dir, { recursive: true, force: true }); });
  const out = join(dir, 'run');
  const { code } = await runCapture(gw.api, out, dir);
  assert.equal(code, 4);
  assert.equal(gw.posts.length, 0);
  assert.equal(existsSync(out), false);
});

test('capture-run.sh refuses to overwrite an existing output path', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dk-capture-'));
  const gw = await mockGateway('QNX');
  t.after(() => { gw.server.close(); rmSync(dir, { recursive: true, force: true }); });
  const { code } = await runCapture(gw.api, dir, dir);
  assert.equal(code, 2);
  assert.equal(gw.posts.length, 0);
});
