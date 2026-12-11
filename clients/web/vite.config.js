import { routes } from './routes.js';
import { pageDescription } from './page-descriptions.js';
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

function offlineSos() {
  return {
    name: 'offline-sos',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle)
        .filter(name => name.startsWith('assets/') && !name.endsWith('.mp4'))
        .map(name => `/${name}`).sort();
      const source = `
const CACHE = 'hayot-sos-__BUILD__';
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(['/sos', ...ASSETS]))
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('hayot-sos-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate' && (url.pathname === '/sos' || url.pathname === '/sos/')) {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match('/sos'))));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(hit => hit || fetch(event.request)));
  }
});`;
      const version = createHash('sha256').update(source).update(bundle['index.html']?.source ?? '').digest('hex').slice(0, 16);
      this.emitFile({ type: 'asset', fileName: 'sos-worker.js', source: source.replace('__BUILD__', version) });
    },
  };
}

export default defineConfig({
  envDir: fileURLToPath(new URL('../..', import.meta.url)),
  plugins: [offlineSos(), {
    name: 'route-html',
    enforce: 'post',
    generateBundle(_, bundle) {
      const shell = bundle['index.html'].source;
      for (const route of routes.filter(path => path !== '/')) {
        const description = pageDescription(route, 'ru');
        if (!description) throw new Error(`Missing description for ${route}`);
        this.emitFile({ type: 'asset', fileName: route.slice(1) + '/index.html',
          source: shell.replace(/<meta name="description" content="[^"]*">/,
            `<meta name="description" content="${description}">`) });
      }
    },
  }],
  build: { assetsInlineLimit: 0 },
});
