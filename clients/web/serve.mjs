import { createServer, request } from 'node:http';
import { createReadStream, existsSync, readFileSync, stat } from 'node:fs';
import { parseEnv } from 'node:util';
import { cleanPath, pageFromUrl, routes } from './routes.js';

const envFile = new URL('../../.env', import.meta.url);
const localEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8').replace(/^\uFEFF/, '')) : {};
const port = Number(process.env.HAYOTPLUS_WEB_PORT || localEnv.HAYOTPLUS_WEB_PORT || 8091);
const backend = new URL(process.env.HAYOTPLUS_API_ORIGIN || localEnv.HAYOTPLUS_API_ORIGIN || 'http://127.0.0.1:8041');
if (backend.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(backend.hostname)) {
  throw new Error('Use an HTTP loopback URL for the local Django server.');
}
const dist = new URL('./dist/', import.meta.url);
if (!existsSync(new URL('index.html', dist))) throw new Error('Build the frontend first with npm run build.');
const contentTypes = new Map([
  ['css', 'text/css; charset=utf-8'],
  ['js', 'text/javascript; charset=utf-8'],
  ['mp4', 'video/mp4'],
  ['webp', 'image/webp'],
  ['woff2', 'font/woff2'],
]);

function serveVideo(file, incoming, outgoing) {
  stat(file, (error, { size } = {}) => {
    if (error) return outgoing.writeHead(404).end();
    const range = incoming.method === 'GET' && !incoming.headers['if-range'] && incoming.headers.range;
    const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    const headers = {
      'Content-Type': 'video/mp4',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Accept-Ranges': 'bytes',
    };
    const start = match?.[1] ? Number(match[1]) : match ? Math.max(0, size - Number(match[2])) : 0;
    const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (range && (!match || start > end)) {
      return outgoing.writeHead(416, { ...headers, 'Content-Range': `bytes */${size}` }).end();
    }
    headers['Content-Length'] = end - start + 1;
    if (match) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    outgoing.writeHead(match ? 206 : 200, headers);
    if (incoming.method === 'HEAD') return outgoing.end();
    const stream = createReadStream(file, { start, end });
    stream.on('error', () => outgoing.destroy());
    outgoing.on('close', () => stream.destroy());
    stream.pipe(outgoing);
  });
}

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
    const localHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (localHosts.includes(incoming.headers.host) && headers.origin === `http://${incoming.headers.host}`) headers.origin = backend.origin;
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
  const builtAsset = /^\/assets\/[\w-]+\.(css|js|mp4|webp|woff2)$/.exec(path);
  // Known routes answer 200; an unknown address without a file extension answers 404 with
  // the application shell, so the client renders its own localized page (ФВ-008).
  const isRoute = routes.includes(cleanPath(path));
  const shell = isRoute || (!builtAsset && !/\.[a-z0-9]+$/i.test(path));
  const asset = shell
    ? [isRoute && page !== '/' ? page.slice(1) + '/index.html' : 'index.html', 'text/html; charset=utf-8']
    : path === '/sos-worker.js' ? ['sos-worker.js', 'text/javascript; charset=utf-8']
    : builtAsset && [path.slice(1), contentTypes.get(builtAsset[1])];
  if (!asset || !['GET', 'HEAD'].includes(incoming.method)) {
    outgoing.writeHead(404).end();
    return;
  }
  const file = new URL(asset[0], dist);
  if (asset[1] === 'video/mp4') return serveVideo(file, incoming, outgoing);
  const stream = createReadStream(file);
  stream.on('open', () => {
    outgoing.writeHead(shell && !isRoute ? 404 : 200, {
      'Content-Type': asset[1],
      'Content-Security-Policy': "default-src 'self'; script-src 'self' https://telegram.org; connect-src 'self' https://air-quality-api.open-meteo.com https://api.open-meteo.com https://services.swpc.noaa.gov; form-action 'self'; frame-ancestors 'none'",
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
