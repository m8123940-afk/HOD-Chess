// Собирает sw.js со списком всех файлов приложения — чтобы ХОД открывался без интернета
import fs from 'fs'; import path from 'path';
const root = new URL('..', import.meta.url).pathname; const VERSION = process.argv[2] || 'hod-5-4-0';
const keep = (p) => /^(index\.html|manifest\.webmanifest|icon\.svg|css\/|js\/|assets\/|engine\/)/.test(p) && !/\.map$/.test(p);
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk('.').map(p => p.replace(/^\.\//, '').split(path.sep).join('/')).filter(keep).sort();
const sw = `// Сгенерировано tools/build_sw.mjs. Офлайн: все файлы приложения кэшируются при установке.
const CACHE = '${VERSION}';
const ASSETS = ['./', ${files.map(f => `'./${f}'`).join(', ')}];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const big = /\\.(wasm|png|svg|woff2?)$/.test(url.pathname);
  if (big) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; }))); return; }
  // HTML/JS/CSS: сначала сеть (обновления приходят сразу), без сети — из кэша
  e.respondWith(fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
`;
fs.writeFileSync(path.join(root, 'sw.js'), sw); console.log('sw.js:', files.length, 'files');
