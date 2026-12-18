// Проверка ответов: всё вычисляется по позиции, а не заучивается
import { Chess } from './vendor/chess.js';
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const opp = (c) => (c === 'w' ? 'b' : 'w');
export function game(fen) { return new Chess(fen, { skipValidation: true }); }
export function uciMove(ch, uci) { try { return ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch { return null; } }
export function legalDests(ch, sq) { try { return ch.moves({ square: sq, verbose: true }).map(m => m.to); } catch { return []; } }
// Безопасность фигуры на поле (упрощённый размен)
export function isSafe(ch, sq) {
  const p = ch.get(sq); if (!p) return true; const them = opp(p.color);
  const att = ch.attackers(sq, them); if (!att.length) return true;
  const minAtt = Math.min(...att.map(s => VAL[ch.get(s).type]));
  if (minAtt < VAL[p.type]) return false;
  const def = ch.attackers(sq, p.color).filter(s => s !== sq);
  return def.length > 0;
}
function afterMove(fen, uci) { const ch = game(fen); const m = uciMove(ch, uci); return m ? { ch, m } : null; }
export function answerAsk(fen, a) {
  const ch = game(fen);
  if (a.check) return ch.inCheck();
  if (a.mate) return ch.isCheckmate();
  if (a.stalemate) return ch.isStalemate();
  if (a.canMove) return !!afterMove(fen, a.canMove);
  if (a.attacked) return ch.isAttacked(a.attacked, a.by);
  if (a.defended) { const p = ch.get(a.defended); return ch.attackers(a.defended, p.color).filter(s => s !== a.defended).length > 0; }
  if (a.safeMove || a.safeCapture) { const r = afterMove(fen, a.safeMove || a.safeCapture); if (!r) return false; return isSafe(r.ch, r.m.to); }
  return false;
}
// Вилка: фигура после хода нападает минимум на две ценные цели и сама не теряется даром
export function isFork(ch, m) {
  const me = m.color, them = opp(me); let targets = 0;
  for (const row of ch.board()) for (const p of row) {
    if (!p || p.color !== them) continue;
    if (!ch.attackers(p.square, me).includes(m.to)) continue;
    if (p.type === 'k' || VAL[p.type] > VAL[m.piece] || !ch.attackers(p.square, them).length) targets++;
  }
  if (targets < 2) return false;
  if (ch.inCheck()) { // соперник может взять вилочную фигуру?
    const caps = ch.moves({ verbose: true }).filter(x => x.to === m.to);
    return caps.every(x => x.piece === 'k' ? ch.attackers(m.to, me).length > 0 : VAL[x.piece] >= VAL[m.piece] && ch.attackers(m.to, me).length > 0);
  }
  return isSafe(ch, m.to);
}
export function checkGoal(fen, uci, step) {
  const r = afterMove(fen, uci); if (!r) return false; const { ch, m } = r;
  if (step.accept && step.accept.length) return step.accept.includes(uci.slice(0, 4)) || step.accept.includes(uci);
  switch (step.goal) {
    case 'mate': return ch.isCheckmate();
    case 'check': return ch.inCheck();
    case 'legal': return true;
    case 'free': return !!m.captured && (isSafe(ch, m.to) || VAL[m.captured] > VAL[m.piece]);
    case 'fork': return isFork(ch, m);
    case 'save': return m.from === step.sq && isSafe(ch, m.to);
  }
  return false;
}
// Подсказка для шага move: первый подходящий ход
export function findSolution(fen, step) {
  const ch = game(fen);
  for (const m of ch.moves({ verbose: true })) { const u = m.from + m.to + (m.promotion || ''); if (checkGoal(fen, u, step)) return u; }
  return null;
}
// ---------- мини-игра «звёзды»: одна фигура без королей ----------
const F = 'abcdefgh';
const DIRS = { R: [[1, 0], [-1, 0], [0, 1], [0, -1]], B: [[1, 1], [1, -1], [-1, 1], [-1, -1]], N: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] };
DIRS.Q = [...DIRS.R, ...DIRS.B]; DIRS.K = DIRS.Q;
export function pieceDests(map, sq) {
  const p = map[sq]; if (!p) return []; const c = p[0], t = p[1]; const f = F.indexOf(sq[0]), r = +sq[1]; const out = [];
  const at = (ff, rr) => (ff < 0 || ff > 7 || rr < 1 || rr > 8) ? undefined : F[ff] + rr;
  if (t === 'P') {
    const dir = c === 'w' ? 1 : -1; const one = at(f, r + dir);
    if (one && !map[one]) { out.push(one); const two = at(f, r + 2 * dir); if (((c === 'w' && r === 2) || (c === 'b' && r === 7)) && two && !map[two]) out.push(two); }
    for (const df of [-1, 1]) { const s = at(f + df, r + dir); if (s && map[s] && map[s][0] !== c) out.push(s); }
    return out;
  }
  const slide = 'RBQ'.includes(t);
  for (const [df, dr] of DIRS[t]) {
    let ff = f + df, rr = r + dr;
    while (true) { const s = at(ff, rr); if (!s) break; if (map[s]) { if (map[s][0] !== c) out.push(s); break; } out.push(s); if (!slide) break; ff += df; rr += dr; }
  }
  return out;
}
// минимальное число ходов, чтобы собрать все цели (BFS по состояниям)
export function starsPar(map, from, goals) {
  const key = (sq, left) => sq + '|' + left.join(',');
  let frontier = [[from, [...goals].sort(), { ...map }]], seen = new Set([key(from, goals)]);
  for (let d = 1; d <= 30 && frontier.length; d++) {
    const next = [];
    for (const [sq, left, m] of frontier) for (const to of pieceDests(m, sq)) {
      const nm = { ...m }; let p = nm[sq]; delete nm[sq];
      if (p[1] === 'P' && (to[1] === '8' || to[1] === '1')) p = p[0] + 'Q';
      nm[to] = p; const nl = left.filter(s => s !== to);
      if (!nl.length) return d; const k = key(to, nl); if (seen.has(k)) continue; seen.add(k); next.push([to, nl, nm]);
    }
    frontier = next;
  }
  return 99;
}
