import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('local web proxy forwards same-origin form posts on both loopback names', { timeout: 10000 }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'hayotplus-web-proxy-'));
  let server;
  const upstream = createServer((req, res) => res.end(req.headers.origin));
  t.after(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'exit');
      server.kill();
      await closed;
    }
    if (upstream.listening) await new Promise(resolve => upstream.close(resolve));
    await rm(root, { recursive: true, force: true });
  });
  const web = join(root, 'clients', 'web');
  await mkdir(join(web, 'dist'), { recursive: true });
  await writeFile(join(web, 'dist', 'index.html'), '<title>QA</title>');
  for (const name of ['serve.mjs', 'routes.js']) {
    await copyFile(new URL('../../clients/web/' + name, import.meta.url), join(web, name));
  }
  await writeFile(join(web, 'package.json'), '{"type":"module"}');

  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const api = 'http://127.0.0.1:' + upstream.address().port;
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));

  server = spawn(process.execPath, ['serve.mjs'], {
    cwd: web,
    env: { ...process.env, HAYOTPLUS_WEB_PORT: String(port), HAYOTPLUS_API_ORIGIN: api },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await once(server.stdout, 'data');
  for (const host of ['127.0.0.1', 'localhost']) {
    const authority = host + ':' + port;
    const result = await new Promise((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port, path: '/api/v1/auth/phone/session/', method: 'POST',
        headers: { Host: authority, Origin: 'http://' + authority },
      }, res => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => resolve(body));
      });
      req.on('error', reject);
      req.end();
    });
    assert.equal(result, api, host);
  }
});
