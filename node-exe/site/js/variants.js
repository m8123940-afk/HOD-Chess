// Варианты задач: одна позиция превращается в 2–4 разные (зеркало по вертикали, смена цвета),
// а выбор из банка случайный, без недавних повторов.
import { PUZZLES, PUZZLE_BY_ID } from './puzzles.js';
import * as store from './store.js';

const F = 'abcdefgh';
const mirFile = (sq) => F[7 - F.indexOf(sq[0])] + sq[1];
const mirRank = (sq) => sq[0] + (9 - +sq[1]);

function mapUci(u, fn) { return fn(u.slice(0, 2)) + fn(u.slice(2, 4)) + u.slice(4); }

function flipFiles(fen) {
  const [b, side, cast, ep, ...rest] = fen.split(' ');
  const rows = b.split('/').map(r => { let o = ''; for (const c of r) o = c + o; return o; });
  return [rows.join('/'), side, cast, ep === '-' ? '-' : mirFile(ep), ...rest].join(' ');
}
function flipColors(fen) {
  const [b, side, cast, ep, ...rest] = fen.split(' ');
  const swap = (c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase();
  const rows = b.split('/').reverse().map(r => [...r].map(c => /[a-z]/i.test(c) ? swap(c) : c).join(''));
  const c2 = cast === '-' ? '-' : [...cast].map(swap).sort((x, y) => 'KQkq'.indexOf(x) - 'KQkq'.indexOf(y)).join('');
  return [rows.join('/'), side === 'w' ? 'b' : 'w', c2, ep === '-' ? '-' : mirRank(ep), ...rest].join(' ');
}

// k: 0 — как есть, 1 — зеркало, 2 — смена цвета, 3 — оба
export function variant(p, k) {
  if (!p || !k || p.theme === 'mine') return p;
  const cast = p.fen.split(' ')[2];
  if ((k & 1) && cast !== '-') k &= 2; // с рокировкой зеркалить нельзя
  if (!k) return p;
  let fen = p.fen, fn = (s) => s;
  if (k & 1) { fen = flipFiles(fen); const f0 = fn; fn = (s) => mirFile(f0(s)); }
  if (k & 2) { fen = flipColors(fen); const f1 = fn; fn = (s) => mirRank(f1(s)); }
  return { ...p, fen, line: p.line.map(u => mapUci(u, fn)), accept: (p.accept || []).map(u => mapUci(u, fn)), vk: k };
}
export const randomVariant = (p) => variant(p, Math.floor(Math.random() * 4));

// Случайная задача по темам и полосе рейтинга, которую давно не показывали
export function pickPuzzle({ th, lo = 0, hi = 9999 } = {}) {
  const s = store.state(); s.seenP = s.seenP || [];
  const seen = new Set(s.seenP);
  const sh = s.adapt || 0; lo += sh; hi += sh; // адаптивная сложность
  let pool = PUZZLES.filter(p => (!th || th.includes(p.theme)) && p.r >= lo && p.r <= hi);
  if (pool.length < 8) pool = PUZZLES.filter(p => (!th || th.includes(p.theme)) && p.r >= lo - 250 && p.r <= hi + 250);
  if (!pool.length) pool = PUZZLES.filter(p => !th || th.includes(p.theme));
  const fresh = pool.filter(p => !seen.has(p.id));
  const list = fresh.length ? fresh : pool;
  const p = list[Math.floor(Math.random() * list.length)];
  markSeen(p.id); return p;
}
export function markSeen(id) {
  const s = store.state(); s.seenP = (s.seenP || []).filter(x => x !== id); s.seenP.push(id);
  if (s.seenP.length > 400) s.seenP.splice(0, s.seenP.length - 400);
}
export const puzzleById = (id) => PUZZLE_BY_ID[id];
