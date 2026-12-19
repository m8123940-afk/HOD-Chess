// Социальные функции: друзья в сети, рейтинг друзей, лига с повышением, недельные квесты,
// напоминания и синхронизация профиля между устройствами.
import * as store from './store.js';
import { connect, onConnect, sub, pub, P, onlineRating, notify, askNotify } from './online.js';
import { myId } from './friends.js';
import { avatarSVG } from './avatar.js';
import { toast, confetti } from './ui.js';
import { sfx } from './sound.js';

const S = () => store.state();
const esc = (t) => String(t || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// ---------- неделя ----------
export function weekStart(d = new Date()) { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; }
export const weekKey = (d) => { const m = weekStart(d); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; };
export function weekXP(wk = weekKey()) { const s = S(); const a = new Date(wk), b = new Date(a); b.setDate(b.getDate() + 7); return Object.entries(s.days || {}).filter(([k]) => { const d = new Date(k); return d >= a && d < b; }).reduce((x, [, v]) => x + v, 0); }

// ---------- присутствие друзей ----------
const presence = new Map(); // id -> {on, ts, n, a, r, x, s}
const presL = new Set();
export const onPresence = (f) => { presL.add(f); return () => presL.delete(f); };
export const isOnline = (id) => { const p = presence.get(id); return !!(p && p.on && Date.now() - p.ts < 150000); };
export const presenceOf = (id) => presence.get(id);
const watched = new Set();
function myPresence(on = 1) { const s = S(); return { on, n: s.name || 'Шахматист', a: s.avatar, r: onlineRating(), x: weekXP(), s: store.streak(), lg: (s.league && s.league.tier) || 0 }; }
function announce() { pub(P + 'p/' + myId(), myPresence(1), { retain: true }); }
function watchFriends() {
  for (const f of S().friends || []) {
    if (watched.has(f.i)) continue; watched.add(f.i);
    sub(P + 'p/' + f.i, (m) => {
      presence.set(f.i, m);
      const fr = (S().friends || []).find(x => x.i === f.i);
      if (fr && m.n) { fr.n = m.n; if (m.a) fr.a = m.a; fr.r = m.r; fr.wx = m.x; fr.s = m.s; fr.or = m.r; fr.seen = m.ts; fr.wk = weekKey(); if (m.lg != null) fr.lg = m.lg; }
      presL.forEach(g => g(f.i, m));
    });
  }
}
let presTimer = null, lastAnnounce = 0;
// ---------- взаимное добавление в друзья ----------
export async function tellFriendAdded(fid) {
  const s = S(); const me = { i: myId(), n: s.name || 'Шахматист', a: s.avatar };
  try { await connect(); pub(P + 'fr/' + fid + '/' + myId(), { p: me }, { retain: true }); } catch {}
}
function listenFriendAdds() {
  sub(P + 'fr/' + myId() + '/+', async (m, topic) => {
    if (!m || !m.p || !m.p.i) return;
    const { addFriend } = await import('./friends.js');
    const isNew = addFriend(m.p, { notifyBack: false });
    if (isNew) { sfx.unlock(); toast(`${m.p.n} добавил тебя в друзья 🤝`); }
    pub(topic, '', { retain: true, raw: true }); // убираем «письмо», чтобы не пришло снова
  });
}
export function startSocial() {
  onConnect(() => listenFriendAdds());
  onConnect(() => { announce(); watchFriends(); });
  clearInterval(presTimer); presTimer = setInterval(() => { if (!document.hidden) announce(); watchFriends(); }, 60000);
  store.subscribe(() => { if (Date.now() - lastAnnounce > 20000) { lastAnnounce = Date.now(); announce(); scheduleReminder(); } watchFriends(); syncSoon(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) announce(); });
  window.addEventListener('pagehide', () => pub(P + 'p/' + myId(), { on: 0, ts: Date.now() }, { retain: true }));
  checkLeagueWeek(); checkWeeklyQuests(); scheduleReminder();
  try { const c = JSON.parse(localStorage.getItem(credKey()) || 'null'); if (c) setSyncCred(c.l, c.p); } catch {}
  onConnect(() => syncNow({ quiet: false })); syncNow({ quiet: false });
  setInterval(() => { if (!document.hidden) syncNow({ quiet: false }); }, 90000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow({ quiet: false }); });
}

// ---------- рейтинг друзей (онлайн) ----------
export function friendsRatingHTML() {
  const s = S(); const fr = s.friends || [];
  if (!fr.length) return '';
  const rows = [{ n: s.name || 'Ты', a: s.avatar, r: onlineRating(), me: true, on: true }, ...fr.map(f => ({ n: f.n, a: f.a, r: f.or || f.r || 400, on: isOnline(f.i), i: f.i }))].sort((a, b) => b.r - a.r);
  return `<div class="cap">Рейтинг онлайн среди друзей</div><div class="card" style="padding:4px 16px">${rows.map((r, i) => `<div class="list-item ${r.me ? 'me-row' : ''}"><b class="rank r${i + 1}">${i + 1}</b><span class="av-on" ${r.i ? `data-fprof="${r.i}"` : ''}>${avatarSVG(r.a, 40)}${r.on ? '<i class="on-dot"></i>' : ''}</span><b style="flex:1">${esc(r.n)}</b><span class="elo-pill">⚡ ${r.r}</span></div>`).join('')}</div>`;
}

// ---------- лига с повышением и понижением ----------
export const TIERS = [['Бронзовая', '#cd7f32'], ['Серебряная', '#9aa5b1'], ['Золотая', '#ffc800'], ['Сапфировая', '#1cb0f6'], ['Рубиновая', '#ff4b4b'], ['Изумрудная', '#58cc02'], ['Аметистовая', '#ce82ff'], ['Жемчужная', '#f5b5c8'], ['Обсидиановая', '#3c3c3c'], ['Алмазная', '#7fe3ff']];
const NAMES = ['Азиз', 'Мадина', 'Тимур', 'Дильноза', 'Санжар', 'Камила', 'Бобур', 'Нигора', 'Алишер', 'Шахноза', 'Жасур', 'Лола', 'Рустам', 'Зарина', 'Отабек', 'Севара', 'Улугбек', 'Фаррух', 'Малика', 'Дима', 'Аня', 'Максим', 'Ирина', 'Артём', 'Ева', 'Никита', 'Сабина', 'Айбек', 'Гульнора', 'Даврон'];
const GROUP = 15, UP = 3, DOWN = 3;
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Соперники лиги: в каждой неделе свои, сила растёт с лигой. Их опыт набирается в течение недели.
function rivals(wk, tier, count) {
  const r = rng(wk + ':' + myId() + ':' + tier); const out = [];
  for (let i = 0; i < count; i++) {
    const n = NAMES[Math.floor(r() * NAMES.length)] + ' ' + 'АБВГДЕЖЗИКЛМНОПРСТУФХ'[Math.floor(r() * 21)] + '.';
    const base = 60 + tier * 45, target = Math.round(base * (0.25 + r() * 2.2)); const lazy = r() < .15;
    const av = { bg: Math.floor(r() * 8), skin: Math.floor(r() * 6), hair: Math.floor(r() * 8), hairColor: Math.floor(r() * 8), eyes: Math.floor(r() * 5), mouth: Math.floor(r() * 5), shirt: Math.floor(r() * 4), shirtColor: Math.floor(r() * 8), hat: r() < .3 ? 1 + Math.floor(r() * 2) : 0 };
    out.push({ n, a: av, target: lazy ? Math.round(target * .2) : target, ph: r() });
  }
  return out;
}
function rivalXP(rv, wk, now = Date.now()) {
  const t0 = new Date(wk).getTime(); const f = Math.max(0, Math.min(1, (now - t0) / (7 * 864e5)));
  const curve = Math.min(1, f * (0.8 + rv.ph * 0.5)); return Math.round(rv.target * Math.pow(curve, 1.1));
}
export function leagueTable(wk = weekKey(), now = Date.now()) {
  const s = S(); const tier = (s.league && s.league.tier) || 0;
  const real = (s.friends || []).filter(f => f.wk === wk).slice(0, 5).map(f => ({ n: f.n, a: f.a, x: f.wx || 0, friend: true, on: isOnline(f.i), i: f.i }));
  const rows = [{ n: s.name || 'Ты', a: s.avatar, x: wk === weekKey() ? weekXP() : (s.league.lastXP || 0), me: true }, ...real, ...rivals(wk, tier, GROUP - 1 - real.length).map(rv => ({ n: rv.n, a: rv.a, x: rivalXP(rv, wk, now) }))];
  return rows.sort((a, b) => b.x - a.x || (a.me ? -1 : 1));
}
export function checkLeagueWeek() {
  const s = S(); const wk = weekKey();
  if (!s.league) { s.league = { tier: 0, wk, history: [] }; store.save(); return; }
  if (s.league.wk === wk) return;
  // неделя закончилась: итог прошлой недели
  const old = s.league.wk; const endT = new Date(old).getTime() + 7 * 864e5 - 1;
  s.league.lastXP = weekXP(old);
  const rows = leagueTable(old, endT); const place = rows.findIndex(r => r.me) + 1;
  const t = s.league.tier; let nt = t, res = 'stay';
  if (place <= UP && s.league.lastXP > 0 && t < TIERS.length - 1) { nt = t + 1; res = 'up'; }
  else if (place > GROUP - DOWN && t > 0) { nt = t - 1; res = 'down'; }
  const gems = place === 1 ? 50 : place === 2 ? 30 : place === 3 ? 20 : 0;
  s.gems += gems; s.league = { tier: nt, wk, history: [{ wk: old, place, tier: t, res }, ...(s.league.history || [])].slice(0, 12), result: { place, res, from: t, to: nt, gems } };
  store.save();
}
export function leagueHTML() {
  const s = S(); const tier = (s.league && s.league.tier) || 0; const [tn, tc] = TIERS[tier]; const rows = leagueTable();
  const end = new Date(weekStart()); end.setDate(end.getDate() + 7); const left = Math.max(0, Math.ceil((end - Date.now()) / 864e5));
  const res = s.league && s.league.result;
  return `<div class="cap">Лига недели</div>
  <div class="card league">
    <div class="lg-head" style="--c:${tc}"><div class="lg-shield">${shield(tc)}</div><div><b>${tn} лига</b><div class="muted">Осталось ${left} дн. · топ-${UP} переходят выше, последние ${DOWN} — ниже</div></div></div>
    ${res && !res.seen ? `<div class="lg-res ${res.res}">${res.res === 'up' ? `🎉 Ты занял ${res.place}-е место и перешёл в ${TIERS[res.to][0]} лигу!` : res.res === 'down' ? `Ты занял ${res.place}-е место и опустился в ${TIERS[res.to][0]} лигу. Вернись наверх!` : `Прошлая неделя: ${res.place}-е место. Ты остался в лиге.`}${res.gems ? ` +${res.gems} 💎` : ''}</div>` : ''}
    <div class="lg-list">${rows.map((r, i) => `${i === UP ? '<div class="lg-zone up">▲ Зона повышения</div>' : ''}${i === GROUP - DOWN && tier > 0 ? '<div class="lg-zone down">▼ Зона понижения</div>' : ''}<div class="list-item ${r.me ? 'me-row' : ''}"><b class="rank r${i + 1}">${i + 1}</b><span class="av-on" ${r.i ? `data-fprof="${r.i}"` : ''}>${avatarSVG(r.a, 36)}${r.on ? '<i class="on-dot"></i>' : ''}</span><span style="flex:1"><b>${esc(r.n)}</b>${r.friend ? ' <span class="tag">друг</span>' : ''}</span><span class="muted">${r.x} оп.</span></div>`).join('')}</div>
  </div>`;
}
export function markLeagueSeen() { const s = S(); if (s.league && s.league.result && !s.league.result.seen) { s.league.result.seen = true; store.save(); } }
const shield = (c) => `<svg viewBox="0 0 48 56" width="44" height="52"><path d="M24 2 L44 9 V27 C44 41 35 50 24 54 C13 50 4 41 4 27 V9Z" fill="${c}" stroke="rgba(0,0,0,.18)" stroke-width="3"/><path d="M24 12 L28 21 L38 22 L30 29 L32 39 L24 34 L16 39 L18 29 L10 22 L20 21Z" fill="#fff" opacity=".9"/></svg>`;

// ---------- недельные квесты ----------
const WQ = [
  { id: 'xp', t: 'Набери 300 опыта за неделю', goal: 300, v: (b) => weekXP(), gems: 40 },
  { id: 'les', t: 'Пройди 10 уроков', goal: 10, v: (b) => S().stats.lessons - b.lessons, gems: 30 },
  { id: 'puz', t: 'Реши верно 40 задач', goal: 40, v: (b) => S().stats.correct - b.correct, gems: 30 },
  { id: 'game', t: 'Сыграй 3 партии (бот или онлайн)', goal: 3, v: (b) => S().stats.games + (S().stats.onlineGames || 0) - b.games, gems: 25 },
  { id: 'days', t: 'Занимайся 5 дней на этой неделе', goal: 5, v: () => { const a = weekStart(); let n = 0; for (let i = 0; i < 7; i++) { const d = new Date(a); d.setDate(d.getDate() + i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if ((S().days || {})[k]) n++; } return n; }, gems: 50 },
];
export function checkWeeklyQuests() {
  const s = S(); const wk = weekKey();
  if (!s.wq || s.wq.wk !== wk) { s.wq = { wk, base: { lessons: s.stats.lessons, correct: s.stats.correct, games: s.stats.games + (s.stats.onlineGames || 0) }, done: [] }; store.save(); }
}
export function weeklyQuestsHTML() {
  checkWeeklyQuests(); const s = S();
  return `<div class="card"><h3 style="margin:0 0 10px">Квесты недели</h3>${WQ.map(q => { const v = Math.max(0, Math.min(q.goal, q.v(s.wq.base))); const done = s.wq.done.includes(q.id);
    return `<div class="quest"><div style="flex:1"><b style="font-size:15px">${q.t}</b><div class="bar" style="margin-top:6px"><i style="width:${v / q.goal * 100}%"></i></div></div>${done ? '<span class="wq-done">✓</span>' : v >= q.goal ? `<button class="btn sm" data-wq="${q.id}">+${q.gems} 💎</button>` : `<span class="muted">${v}/${q.goal}</span>`}</div>`; }).join('')}</div>`;
}
export function bindWeeklyQuests(root, rerender) {
  root.querySelectorAll('[data-wq]').forEach(b => b.onclick = () => { const s = S(); const q = WQ.find(x => x.id === b.dataset.wq); if (s.wq.done.includes(q.id)) return; s.wq.done.push(q.id); s.gems += q.gems; sfx.unlock(); confetti(50); toast(`Квест выполнен! +${q.gems} 💎`); store.save(); rerender && rerender(); });
}

// ---------- напоминания ----------
export async function setReminder(time) {
  const s = S(); s.settings.remind = time || ''; store.save();
  if (time && !(await askNotify())) { toast('Разреши уведомления в настройках браузера или телефона'); return false; }
  await scheduleReminder(); return true;
}
let remTimer = null;
export async function scheduleReminder() {
  const s = S(); const t = s.settings && s.settings.remind; clearTimeout(remTimer);
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (LN) { // в Android-приложении — настоящее ежедневное напоминание, даже если приложение закрыто
    try { await LN.cancel({ notifications: [{ id: 7001 }] }); if (t) { const [h, m] = t.split(':').map(Number); await LN.schedule({ notifications: [{ id: 7001, title: 'Хоп ждёт тебя! 🐴', body: 'Пять минут шахмат — и серия продолжается 🔥', schedule: { on: { hour: h, minute: m }, repeats: true, allowWhileIdle: true } }] }); } } catch {}
    return;
  }
  // В браузере: сообщаем service worker'у время и состояние — он сам покажет напоминание, даже если ХОД закрыт
  try {
    const d = Object.keys(s.days || {}).sort().pop() || '';
    const c = await caches.open('hod-meta'); await c.put('./__state', new Response(JSON.stringify({ remind: t || '19:00', off: !t, lastDay: d, streak: store.streak() })));
    const reg = await navigator.serviceWorker?.ready;
    if (t && reg && 'periodicSync' in reg) { const p = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => ({ state: 'denied' })); if (p.state === 'granted') await reg.periodicSync.register('hod-remind', { minInterval: 3 * 3600 * 1000 }); }
  } catch {}
  pushSubscribe(t).catch(() => {});
  if (!t) return; // запасной вариант — пока вкладка открыта
  const [h, m] = t.split(':').map(Number); const at = new Date(); at.setHours(h, m, 0, 0); if (at < Date.now()) at.setDate(at.getDate() + 1);
  remTimer = setTimeout(() => { if (!store.todayXP()) notify('Хоп ждёт тебя! 🐴', 'Пять минут шахмат — и серия продолжается 🔥'); scheduleReminder(); }, Math.min(at - Date.now(), 2 ** 31 - 1));
}

// ---------- push через свой сервер (Cloudflare Worker): работает, даже когда ХОД закрыт ----------
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function pushSubscribe(t) {
  const { PUSH_SERVER, VAPID_PUBLIC } = await import('./config.js');
  if (!PUSH_SERVER || !VAPID_PUBLIC || !('PushManager' in window)) return;
  const reg = await navigator.serviceWorker?.ready; if (!reg) return;
  let sub = await reg.pushManager.getSubscription();
  if (!t) { if (sub) { await fetch(PUSH_SERVER + '/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); } return; }
  if (Notification.permission !== 'granted') return;
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  await fetch(PUSH_SERVER + '/subscribe', { method: 'POST', body: JSON.stringify({ sub: sub.toJSON(), remind: t, tz: -new Date().getTimezoneOffset(), lastDay: store.todayXP() ? (Object.keys(S().days || {}).sort().pop() || '') : '' }) });
}
// после каждого занятия: обновить состояние для service worker и сообщить серверу «сегодня уже занимался»
let seenDay = '';
export async function noteActivity() {
  try {
    const s = S(); const d = Object.keys(s.days || {}).sort().pop() || '';
    const c = await caches.open('hod-meta'); const old = await c.match('./__state').then(r => r ? r.json() : {}).catch(() => ({}));
    await c.put('./__state', new Response(JSON.stringify({ ...old, remind: (s.settings && s.settings.remind) || '19:00', off: !(s.settings && s.settings.remind), lastDay: d, streak: store.streak() })));
    if (!store.todayXP() || seenDay === d) return; seenDay = d;
    const { PUSH_SERVER } = await import('./config.js'); const reg = await navigator.serviceWorker?.ready; const sub = PUSH_SERVER && reg && await reg.pushManager?.getSubscription();
    if (sub) await fetch(PUSH_SERVER + '/seen', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint, day: d, streak: store.streak() }) });
  } catch {}
}
// ---------- синхронизация профиля ----------
// Копия профиля шифруется (AES-GCM, ключ из логина и PIN) и хранится на сервере как «закреплённое» сообщение.
// Без логина и PIN прочитать её нельзя. На другом устройстве: войти тем же логином и PIN → «Загрузить из облака».
async function keyFor(login, pin) {
  const enc = new TextEncoder(); const base = await crypto.subtle.importKey('raw', enc.encode(login.toLowerCase() + ':' + pin), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('hod5-topic'), iterations: 60000, hash: 'SHA-256' }, base, 128));
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('hod5-sync'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { key, topic: P + 'sync/' + [...bits].map(b => b.toString(16).padStart(2, '0')).join('') };
}
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const unb64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function gz(u8, dir) { if (!('CompressionStream' in window)) return u8; const st = new Blob([u8]).stream().pipeThrough(dir ? new CompressionStream('gzip') : new DecompressionStream('gzip')); return new Uint8Array(await new Response(st).arrayBuffer()); }
let syncCred = null;
export function setSyncCred(login, pin) { syncCred = login && pin ? { login, pin } : null; }
export async function syncUp(login, pin) {
  await connect(); const { key, topic } = await keyFor(login, pin);
  const s = S();
  const plain = await gz(new TextEncoder().encode(JSON.stringify(s)), true); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  pub(topic, { v: 1, z: 'CompressionStream' in window ? 1 : 0, iv: b64(iv), d: b64(ct), ts: Date.now() }, { retain: true });
  return true;
}
export async function syncDown(login, pin, timeout = 8000) {
  await connect(); const { key, topic } = await keyFor(login, pin);
  const m = await new Promise((res) => { let off; const t = setTimeout(() => { off && off(); res(null); }, timeout); off = sub(topic, (x) => { clearTimeout(t); off(); res(x); }); });
  if (!m || !m.d) return null;
  let plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.d)));
  if (m.z) plain = await gz(plain, false);
  return JSON.parse(new TextDecoder().decode(plain));
}
// Слияние двух копий профиля (телефон + компьютер): прогресс не теряется ни с одной стороны
export function mergeState(a, b, preferB = false) {
  if (!a) return b; if (!b) return a;
  const [nw, od] = preferB || (a.upd || 0) < (b.upd || 0) ? [b, a] : [a, b];
  const o = JSON.parse(JSON.stringify(nw));
  const maxMap = (x = {}, y = {}) => { const r = { ...x }; for (const [k, v] of Object.entries(y)) r[k] = Math.max(r[k] || 0, v); return r; };
  const byId = (x = [], y = [], id = 'id') => { const m = new Map(); [...y, ...x].forEach(e => e && m.set(e[id], { ...(m.get(e[id]) || {}), ...e })); return [...m.values()]; };
  o.xp = Math.max(a.xp || 0, b.xp || 0);
  o.days = maxMap(a.days, b.days);
  o.done = { ...od.done, ...nw.done }; for (const k of Object.keys(od.done || {})) if (nw.done && nw.done[k]) o.done[k] = { ...nw.done[k], best: Math.max(nw.done[k].best || 0, od.done[k].best || 0), times: Math.max(nw.done[k].times || 0, od.done[k].times || 0) };
  o.chests = { ...od.chests, ...nw.chests }; o.frozen = { ...od.frozen, ...nw.frozen };
  o.review = { ...od.review, ...nw.review }; for (const [k, v] of Object.entries(od.review || {})) if (nw.review && nw.review[k] && (v.seen || 0) > (nw.review[k].seen || 0)) o.review[k] = v;
  o.stats = maxMap(a.stats, b.stats); o.ach = maxMap(a.ach, b.ach); o.eg = maxMap(a.eg, b.eg);
  o.friends = byId(nw.friends, od.friends, 'i');
  o.games = byId(nw.games, od.games).sort((x, y) => (y.date || 0) - (x.date || 0)).slice(0, 60);
  o.cgames = byId(nw.cgames, od.cgames); o.myPuzzles = byId(nw.myPuzzles, od.myPuzzles);
  o.owned = { ...od.owned, ...nw.owned }; for (const k of Object.keys(od.owned || {})) o.owned[k] = [...new Set([...(od.owned[k] || []), ...((nw.owned || {})[k] || [])])];
  o.seenP = [...new Set([...(od.seenP || []), ...(nw.seenP || [])])].slice(-400);
  o.rating = Math.max(a.rating || 0, b.rating || 0) === (nw.rating || 0) ? nw.rating : nw.rating;
  o.gems = Math.max(a.gems || 0, b.gems || 0); o.onboarded = !!(a.onboarded || b.onboarded);
  if (!nw.avatar && od.avatar) o.avatar = od.avatar; if (!nw.name && od.name) o.name = od.name;
  o.upd = Math.max(a.upd || 0, b.upd || 0);
  return o;
}
const credKey = () => 'hod_sync_' + ((store.activeAccount && store.activeAccount()) || {}).id;
export function rememberCred(login, pin) { setSyncCred(login, pin); try { localStorage.setItem(credKey(), JSON.stringify({ l: login, p: pin })); } catch {} }
export function forgetCred() { syncCred = null; try { localStorage.removeItem(credKey()); } catch {} }
export const hasCred = () => !!syncCred;
// Подтянуть изменения с другого устройства и отправить свои
let pulling = false;
export async function syncNow({ quiet = true } = {}) {
  const G = await import('./google.js'); const gAcc = G.googleAccount();
  if ((!syncCred && !gAcc) || pulling) return false; pulling = true;
  try {
    const remote = gAcc ? await G.driveLoad() : await syncDown(syncCred.login, syncCred.pin, 6000);
    const local = S();
    // Сливаем всегда, когда облачная копия изменилась с прошлого раза (раньше сравнение с локальным временем
    // пропускало изменения другого устройства). Первая синхронизация на устройстве: облачный профиль главный
    // (аватар, имя, настройки берутся оттуда), числа — максимум из двух.
    if (remote && remote.v === 5 && (remote.upd || 0) !== (local.remoteUpd || 0)) {
      const first = !local.remoteUpd;
      const m = mergeState(local, remote, first); m.remoteUpd = m.upd; m.syncedUpd = m.upd;
      if (JSON.stringify(m) !== JSON.stringify(local)) {
        store.importData(JSON.stringify(m));
        if (m.name) { try { store.updateAccount({ name: m.name }); } catch {} }
        if (!quiet) toast('Прогресс с другого устройства загружен ☁️');
        window.dispatchEvent(new Event('hod-synced'));
      }
    }
    S().remoteUpd = S().upd; S().syncedUpd = S().upd;
    if (gAcc) await G.driveSave(S()); else await syncUp(syncCred.login, syncCred.pin);
    store.save(false);
    return true;
  } catch { return false; } finally { pulling = false; }
}
let syncT = null;
function syncSoon() { const s = S(); const a = store.activeAccount && store.activeAccount(); if ((!syncCred && !(a && a.google)) || s.settings.autoSync === false) return; clearTimeout(syncT); syncT = setTimeout(() => syncNow(), 4000); }
