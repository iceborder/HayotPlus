import { createServer, request } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { cleanPath, pageFromUrl, routes } from './routes.js';

const port = Number(process.env.HAYOTPLUS_WEB_PORT || 8091);
const backend = new URL(process.env.HAYOTPLUS_API_ORIGIN || 'http://127.0.0.1:8041');
if (backend.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(backend.hostname)) {
  throw new Error('Use an HTTP loopback URL for the local Django server.');
}
const dist = new URL('./dist/', import.meta.url);
if (!existsSync(new URL('index.html', dist))) throw new Error('Build the frontend first with npm run build.');
const contentTypes = new Map([
  ['css', 'text/css; charset=utf-8'],
  ['js', 'text/javascript; charset=utf-8'],
  ['webp', 'image/webp'],
  ['woff2', 'font/woff2'],
]);

createServer((incoming, outgoing) => {
  const url = new URL(incoming.url, 'http://localhost');
  const path = url.pathname;
  const page = pageFromUrl(url);
  if (page !== cleanPath(path) && ['GET', 'HEAD'].includes(incoming.method)) {
    outgoing.writeHead(302, { Location: page }).end();
    return;
  }
  if (path === '/session-bootstrap' || path.startsWith('/api/v1/')) {
    const target = new URL(backend);
    target.pathname = path === '/session-bootstrap' ? '/' : path;
    target.search = new URL(incoming.url, 'http://localhost').search;
    const headers = { ...incoming.headers, host: backend.host };
    if (headers.origin === `http://127.0.0.1:${port}`) headers.origin = backend.origin;
    const upstream = request(target, { method: incoming.method, headers }, response => {
      outgoing.writeHead(response.statusCode, response.headers);
      response.pipe(outgoing);
    });
    upstream.on('error', () => {
      if (!outgoing.headersSent) outgoing.writeHead(502, { 'Cache-Control': 'no-store' });
      outgoing.end();
    });
    incoming.pipe(upstream);
    return;
  }
  const builtAsset = /^\/assets\/[\w-]+\.(css|js|webp|woff2)$/.exec(path);
  // Known routes answer 200; an unknown address without a file extension answers 404 with
  // the application shell, so the client renders its own localized page (ФВ-008).
  const isRoute = routes.includes(cleanPath(path));
  const shell = isRoute || (!builtAsset && !/\.[a-z0-9]+$/i.test(path));
  const asset = shell
    ? ['index.html', 'text/html; charset=utf-8']
    : path === '/sos-worker.js' ? ['sos-worker.js', 'text/javascript; charset=utf-8']
    : builtAsset && [path.slice(1), contentTypes.get(builtAsset[1])];
  if (!asset || !['GET', 'HEAD'].includes(incoming.method)) {
    outgoing.writeHead(404).end();
    return;
  }
  const stream = createReadStream(new URL(asset[0], dist));
  stream.on('open', () => {
    outgoing.writeHead(shell && !isRoute ? 404 : 200, {
      'Content-Type': asset[1],
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://air-quality-api.open-meteo.com https://api.open-meteo.com; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': builtAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (incoming.method === 'HEAD') {
      stream.destroy();
      outgoing.end();
    } else stream.pipe(outgoing);
  });
  stream.on('error', () => {
    if (!outgoing.headersSent) outgoing.writeHead(404);
    outgoing.end();
  });
}).listen(port, '127.0.0.1', () => console.log(`HayotPlus web: http://127.0.0.1:${port}/`));
