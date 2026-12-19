// Локальное хранение прогресса (всё бесплатно, без аккаунтов)
// ---------- профили на устройстве ----------
const ACC = 'hod5_accounts';
export function accounts() { try { return JSON.parse(localStorage.getItem(ACC)) || { list: [], active: null }; } catch { return { list: [], active: null }; } }
const saveAcc = (a) => localStorage.setItem(ACC, JSON.stringify(a));
// миграция старого прогресса (до профилей)
(function migrate() { const a = accounts(); const old = localStorage.getItem('hod5'); if (old && !a.list.length) { try { const o = JSON.parse(old); const id = 'u' + Date.now().toString(36); localStorage.setItem('hod5:' + id, old); a.list.push({ id, username: (o.name || 'player').toLowerCase().replace(/\s+/g, ''), name: o.name || 'Шахматист', created: Date.now() }); a.active = id; saveAcc(a); localStorage.removeItem('hod5'); } catch {} } })();
export const activeAccount = () => { const a = accounts(); return a.list.find(x => x.id === a.active) || null; };
const KEY = activeAccount() ? 'hod5:' + activeAccount().id : 'hod5:pending';
export async function hashPin(pin) { if (!pin) return ''; try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hod:' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return 'p' + pin; } }
export async function createAccount({ username, name, email, pin }) {
  const a = accounts(); const id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  a.list.push({ id, username, name, email: email || '', pin: await hashPin(pin), created: Date.now() }); a.active = id; saveAcc(a);
  S.name = name; localStorage.setItem('hod5:' + id, JSON.stringify(S)); localStorage.removeItem('hod5:pending');
}
export async function login(id, pin) { const a = accounts(); const u = a.list.find(x => x.id === id); if (!u) return false; if (u.pin && u.pin !== await hashPin(pin)) return false; a.active = id; saveAcc(a); return true; }
export function logout() { const a = accounts(); a.active = null; saveAcc(a); }
export function deleteAccount(id) { const a = accounts(); a.list = a.list.filter(x => x.id !== id); if (a.active === id) a.active = null; saveAcc(a); localStorage.removeItem('hod5:' + id); }
export function updateAccount(patch) { const a = accounts(); const u = a.list.find(x => x.id === a.active); if (u) { Object.assign(u, patch); saveAcc(a); } }
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const dayKey = today;
const defaults = () => ({
  v: 5, onboarded: false, name: '', survey: {}, goal: 20,
  rating: 400, puzzleRating: 600, xp: 0, gems: 50,
  done: {},          // lessonId -> {best: 0..1, times}
  unlockedTo: null,  // id первого доступного узла после теста
  chests: {},        // chestId -> true
  days: {},          // 'YYYY-MM-DD' -> xp за день
  review: {},        // puzzleId -> {box, due, seen, wrong}
  stats: { lessons: 0, puzzles: 0, correct: 0, games: 0, wins: 0, perfect: 0 },
  settings: { sound: true, dark: false, coords: true, dots: true, autoQueen: false, haptics: true, motion: true, hopTalk: true, speed: 'normal', board: 'brown', pieces: 'cburnett', voice: true, voiceName: '', voiceRate: 1 },
  freeze: 1, frozen: {}, avatar: null, friends: [], cgames: [], games: [], owned: { board: ['brown'], av: [] }, boostUntil: 0, myId: null,
});
let S = load();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 5) return { ...defaults(), ...s, settings: { ...defaults().settings, ...s.settings }, stats: { ...defaults().stats, ...s.stats }, owned: { ...defaults().owned, ...(s.owned || {}) }, frozen: s.frozen || {} }; } catch {} return defaults(); }
export const state = () => S;
export function save(touch = true) { if (touch) S.upd = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} listeners.forEach(f => f(S)); }
const listeners = new Set();
// Заморозка серии: если вчера пропущен, а позавчера занимались — тратим заморозку
export function applyFreeze() {
  const k = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const y = new Date(); y.setDate(y.getDate() - 1); const y2 = new Date(); y2.setDate(y2.getDate() - 2);
  if (!S.days[k(y)] && !S.frozen[k(y)] && (S.days[k(y2)] || S.frozen[k(y2)]) && S.freeze > 0) { S.freeze--; S.frozen[k(y)] = true; save(); return true; }
  return false;
}
export const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export function reset() { const keepName = S.name; S = defaults(); S.name = keepName; S.onboarded = false; save(); }
export const boostOn = () => S.boostUntil > Date.now();
export function addXP(n) { if (!n) return; if (boostOn()) n *= 2; S.xp += n; const k = today(); S.days[k] = (S.days[k] || 0) + n; save(); }
export function streak() {
  let n = 0; const d = new Date();
  const key = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  if (!S.days[key(d)]) d.setDate(d.getDate() - 1);
  while (S.days[key(d)] || S.frozen[key(d)]) { if (S.days[key(d)]) n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const todayXP = () => S.days[today()] || 0;
// Интервальное повторение (коробки Лейтнера): 0 → завтра, 1 → 3 дня, 2 → 7, 3 → 16, 4 → 35
const GAP = [0, 1, 3, 7, 16, 35];
export function reviewResult(id, ok) {
  const r = S.review[id] || { box: 0, seen: 0, wrong: 0 };
  r.seen++; if (ok) r.box = Math.min(5, r.box + 1); else { r.box = 0; r.wrong++; }
  const d = new Date(); d.setDate(d.getDate() + GAP[r.box]); r.due = d.toISOString().slice(0, 10);
  S.review[id] = r; save();
}
export const dueReviews = () => Object.entries(S.review).filter(([, r]) => r.due <= today() && r.box < 5).map(([id]) => id);
// Рейтинг задач: упрощённый Эло
export function puzzleElo(pr, ok) {
  const e = 1 / (1 + Math.pow(10, (pr - S.puzzleRating) / 400));
  const k = S.stats.puzzles < 20 ? 24 : 12;
  S.puzzleRating = Math.max(100, Math.round(S.puzzleRating + k * ((ok ? 1 : 0) - e))); save();
}
export function exportData() { return JSON.stringify(S); }
export function importData(txt) { const o = JSON.parse(txt); if (o.v !== 5) throw new Error('bad'); S = { ...defaults(), ...o }; save(); }
