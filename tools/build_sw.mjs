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
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'hod-meta').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const big = /\\.(wasm|png|svg|woff2?)$/.test(url.pathname);
  if (big) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; }))); return; }
  // HTML/JS/CSS: сначала сеть (обновления приходят сразу), без сети — из кэша
  e.respondWith(fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
// Напоминание, даже когда ХОД закрыт (Chrome/Edge на Android и ПК, если ХОД установлен как приложение):
// браузер сам будит этот файл примерно раз в день, без всякого сервера.
self.addEventListener('periodicsync', (e) => { if (e.tag === 'hod-remind') e.waitUntil(remind()); });
// Тексты в стиле Duolingo: зависят от серии и от того, сколько дней ты не заходил
function pickMsg(st, today) {
  const n = st.streak || 0; const last = st.lastDay ? new Date(st.lastDay) : null;
  const miss = last ? Math.round((new Date(today) - last) / 864e5) : 0;
  const R = (a) => a[Math.floor(Math.random() * a.length)];
  if (miss >= 5) return ['Хоп 🐴', R(['Похоже, эти напоминания не работают. Хоп будет присылать их реже… 😢', 'Хоп оставил доску расставленной. Вдруг ты вернёшься?', 'Мы скучаем. Даже ладья на a1 скучает.'])];
  if (miss >= 2) return ['Хоп ждёт тебя! 🐴', R(['Уже ' + miss + ' дня без шахмат. Хоп сидит у доски и ждёт…', 'Задачи сами себя не решат 😏', 'Конь ходит буквой Г. А ты сегодня ходил?', 'Один урок — и всё снова как раньше 💚'])];
  if (n >= 2) return ['🔥 Серия под угрозой!', R([n + ' дн. подряд! Не дай огоньку погаснуть — один урок спасёт серию.', 'Твоя серия ' + n + ' дн. Хоп держит за неё копыта 🤞', 'Ещё один день — и серия станет ' + (n + 1) + '! Погнали?'])];
  return [R(['Хоп ждёт тебя! 🐴', 'ХОД ♞', 'Время шахмат ⏰']), R(['Пять минут шахмат — и день прожит не зря ♟️', 'Хоп приготовил новую задачку 🧩', 'Ферзь заскучал на d1 👑', 'Гроссмейстерами не рождаются — ими становятся по 5 минут в день', 'Новый дебют ждёт тебя 📖', 'В лиге тебя обгоняют! Верни своё место 🏆', 'Вилка, связка, рентген… Что выучим сегодня?'])];
}
async function remind(fromPush) {
  let st = {}; try { const r = await (await caches.open('hod-meta')).match('./__state'); if (r) st = await r.json(); } catch {}
  const d = new Date(); const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (st.off || st.lastDay === today || st.shown === today) return fromPush ? self.registration.showNotification('ХОД ♞', { body: 'Сегодня ты уже занимался — так держать! 💚', icon: './assets/icons/icon-192.png', tag: 'hod-remind', silent: true }) : undefined;
  if (!fromPush) { const [h, m] = (st.remind || '19:00').split(':').map(Number); if (d.getHours() * 60 + d.getMinutes() < h * 60 + m) return; }
  const miss = st.lastDay ? Math.round((new Date(today) - new Date(st.lastDay)) / 864e5) : 0;
  if (miss >= 5 && st.shown && (new Date(today) - new Date(st.shown)) / 864e5 < 3) return; // после долгого перерыва — реже, как у Duolingo
  const [title, body] = pickMsg(st, today);
  await self.registration.showNotification(title, { body, icon: './assets/icons/icon-192.png', badge: './assets/icons/icon-192.png', tag: 'hod-remind', data: { url: './' } });
  st.shown = today; try { await (await caches.open('hod-meta')).put('./__state', new Response(JSON.stringify(st))); } catch {}
}
// Настоящие push-уведомления (когда ХОД закрыт): сервер присылает пустой «толчок», текст выбираем здесь
self.addEventListener('push', (e) => { e.waitUntil(remind(true)); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
`;
fs.writeFileSync(path.join(root, 'sw.js'), sw); console.log('sw.js:', files.length, 'files');
