// Сгенерировано tools/build_sw.mjs. Офлайн: все файлы приложения кэшируются при установке.
const CACHE = 'hod-5-6-6';
const ASSETS = ['./', './assets/fonts/nunito-cyrillic-700-normal.woff2', './assets/fonts/nunito-cyrillic-800-normal.woff2', './assets/fonts/nunito-cyrillic-900-normal.woff2', './assets/fonts/nunito-latin-700-normal.woff2', './assets/fonts/nunito-latin-800-normal.woff2', './assets/fonts/nunito-latin-900-normal.woff2', './assets/icons/apple-touch-icon.png', './assets/icons/favicon-144.png', './assets/icons/favicon-32.png', './assets/icons/favicon-48.png', './assets/icons/favicon-96.png', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/pieces/cburnett/bB.svg', './assets/pieces/cburnett/bK.svg', './assets/pieces/cburnett/bN.svg', './assets/pieces/cburnett/bP.svg', './assets/pieces/cburnett/bQ.svg', './assets/pieces/cburnett/bR.svg', './assets/pieces/cburnett/wB.svg', './assets/pieces/cburnett/wK.svg', './assets/pieces/cburnett/wN.svg', './assets/pieces/cburnett/wP.svg', './assets/pieces/cburnett/wQ.svg', './assets/pieces/cburnett/wR.svg', './css/app.css', './engine/stockfish-17.1-lite-single-03e3232.js', './engine/stockfish-17.1-lite-single-03e3232.wasm', './icon.svg', './index.html', './js/achievements.js', './js/analysis.js', './js/app.js', './js/auth.js', './js/avatar.js', './js/board.js', './js/config.js', './js/course.js', './js/course2.js', './js/course3.js', './js/endgames.js', './js/engine.js', './js/explain.js', './js/friends.js', './js/google.js', './js/hop.js', './js/icons.js', './js/lesson.js', './js/linked.js', './js/mascot.js', './js/onboarding.js', './js/online.js', './js/openings.js', './js/play.js', './js/puzzles.js', './js/puzzles_motifs.js', './js/qr.js', './js/race.js', './js/rules.js', './js/social.js', './js/sound.js', './js/store.js', './js/ui.js', './js/variants.js', './js/vendor/chess.js', './js/vendor/jsQR.js', './js/vendor/mqtt.esm.js', './js/vendor/qrcode.mjs', './js/voice.js', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'hod-meta').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const big = /\.(wasm|png|svg|woff2?)$/.test(url.pathname);
  if (big) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; }))); return; }
  // HTML/JS/CSS: сначала сеть (обновления приходят сразу), без сети — из кэша
  e.respondWith(fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
// Напоминание, даже когда ХОД закрыт (Chrome/Edge на Android и ПК, если ХОД установлен как приложение):
// браузер сам будит этот файл примерно раз в день, без всякого сервера.
self.addEventListener('periodicsync', (e) => { if (e.tag === 'hod-remind') e.waitUntil(remind()); });
async function remind() {
  let st = {}; try { const r = await (await caches.open('hod-meta')).match('./__state'); if (r) st = await r.json(); } catch {}
  const d = new Date(); const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (st.off || st.lastDay === today || st.shown === today) return;
  const [h, m] = (st.remind || '19:00').split(':').map(Number); if (d.getHours() * 60 + d.getMinutes() < h * 60 + m) return;
  const lines = ['Пять минут шахмат — и серия продолжается 🔥', 'Хоп приготовил новую задачку 🧩', 'Твоя серия ' + (st.streak || 0) + ' дн. — не дай ей погаснуть!', 'Одна партия с Хопом? ♞'];
  await self.registration.showNotification('Хоп ждёт тебя! 🐴', { body: lines[Math.floor(Math.random() * lines.length)], icon: './assets/icons/icon-192.png', badge: './assets/icons/icon-192.png', tag: 'hod-remind' });
  st.shown = today; try { await (await caches.open('hod-meta')).put('./__state', new Response(JSON.stringify(st))); } catch {}
}
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
