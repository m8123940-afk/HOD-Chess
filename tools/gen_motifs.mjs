// Генератор задач по мотивам: мат двумя ладьями (ladder), мат ферзём (qmate), вскрытый шах (disc).
// Каждая позиция проверяется chess.js: легальность, мат/выигрыш ферзя, все подходящие ходы — в accept.
import { Chess } from '../js/vendor/chess.js';
import fs from 'fs';
let seed = 12345; const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const F = 'abcdefgh'; const sq = (f, r) => F[f] + (r + 1); const ri = (n) => Math.floor(R() * n);
function place(pcs) { // pcs: [[piece, square]]
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const [p, s] of pcs) { const f = F.indexOf(s[0]), r = +s[1] - 1; if (board[r][f]) return null; board[r][f] = p; }
  let fen = ''; for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = board[r][f]; if (!p) e++; else { if (e) fen += e; e = 0; fen += p; } } if (e) fen += e; if (r) fen += '/'; }
  return fen;
}
function mk(fenBoard, turn = 'w') { try { const c = new Chess(fenBoard + ` ${turn} - - 0 1`); const b = new Chess(fenBoard + ` ${turn === 'w' ? 'b' : 'w'} - - 0 1`); if (b.inCheck()) return null; return c; } catch { return null; } }
const uci = (m) => m.from + m.to + (m.promotion || '');
const out = []; const seen = new Set();
function mates(c) { return c.moves({ verbose: true }).filter(m => { c.move(m); const ok = c.isCheckmate(); c.undo(); return ok; }); }
// --- мат двумя ладьями / ладьёй и ферзём по краю
function genMate(kind, want) {
  let n = 0, tries = 0;
  while (n < want && tries++ < 400000) {
    const edge = ri(4); // 0: 8-я горизонталь, 1: 1-я, 2: a-вертикаль, 3: h-вертикаль
    let bk; if (edge < 2) bk = sq(ri(8), edge === 0 ? 7 : 0); else bk = sq(edge === 2 ? 0 : 7, ri(8));
    const wk = sq(ri(8), ri(8)); const a = sq(ri(8), ri(8)), b = sq(ri(8), ri(8));
    const pcs = kind === 'ladder' ? [['k', bk], ['K', wk], ['R', a], ['R', b]] : [['k', bk], ['K', wk], ['Q', a]];
    if (kind === 'ladder' && R() < .3) pcs.push(['p', sq(ri(8), 1 + ri(5))]);
    const fb = place(pcs); if (!fb) continue; const c = mk(fb); if (!c || c.inCheck()) continue;
    if (c.moves().length < 5) continue;
    const ms = mates(c); if (!ms.length || ms.length > 2) continue;
    // в ladder мат должна ставить ладья; король белых не рядом вплотную (интереснее) — допускаем
    if (kind === 'ladder' && !ms.every(m => m.piece === 'r')) continue;
    if (kind === 'qmate' && !ms.every(m => m.piece === 'q')) continue;
    // черные не должны быть в пате до хода и позиция не тривиальна (у ферзя есть «ловушки» — шахи без мата)
    const checks = c.moves({ verbose: true }).filter(m => { c.move(m); const k = c.inCheck() && !c.isCheckmate(); c.undo(); return k; });
    if (checks.length < 1) continue;
    const key = fb; if (seen.has(key)) continue; seen.add(key);
    out.push({ fen: c.fen(), line: [uci(ms[0])], accept: ms.map(uci), theme: kind, r: kind === 'ladder' ? 520 + ri(260) : 640 + ri(320), chk: 0 }); n++;
  }
}
// --- вскрытый шах с выигрышем ферзя
function genDisc(want) {
  let n = 0, tries = 0;
  while (n < want && tries++ < 400000) { if (tries % 50000 === 0) console.log('disc tries', tries, n);
    // строим линию: король чёрных — блокирующая белая фигура — дальнобойная белая фигура
    const kf = ri(8), kr = 3 + ri(5); const dirs = [[1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]]; const [dx, dy] = dirs[ri(dirs.length)];
    const diag = dx && dy; const dist = 3 + ri(4); const sf = kf + dx * dist, sr = kr + dy * dist; if (sf < 0 || sf > 7 || sr < 0 || sr > 7) continue;
    const bd = 1 + ri(dist - 1); const bf = kf + dx * bd, br = kr + dy * bd;
    const shooter = diag ? (R() < .7 ? 'B' : 'Q') : (R() < .7 ? 'R' : 'Q');
    const pcs = [['k', sq(kf, kr)], [shooter, sq(sf, sr)], [['N', 'N', 'B', 'R'][ri(4)], sq(bf, br)], ['K', sq(ri(8), ri(2))], ['q', sq(ri(8), 2 + ri(6))]];
    for (let i = 0; i < 2 + ri(4); i++) pcs.push([['p', 'p', 'P', 'P', 'n', 'b'][ri(6)], sq(ri(8), 1 + ri(6))]);
    const fb = place(pcs); if (!fb) continue; const c = mk(fb); if (!c || c.inCheck() || c.isGameOver()) continue;
    const good = [];
    for (const m of c.moves({ verbose: true })) {
      c.move(m); if (!c.inCheck() || c.isCheckmate()) { c.undo(); continue; }
      // шах даёт не сходившая фигура (вскрытый шах)
      const ksq = c.board().flat().find(p => p && p.type === 'k' && p.color === 'b').square;
      const att = c.attackers(ksq, 'w'); if (att.includes(m.to) && att.length === 1) { c.undo(); continue; }
      // после любого ответа чёрных белые берут ферзя (или ставят мат)
      let ok = true;
      for (const r of c.moves({ verbose: true })) { c.move(r); const qs = c.board().flat().find(p => p && p.type === 'q' && p.color === 'b'); const win = c.isCheckmate() || (qs ? c.moves({ verbose: true }).some(x => x.to === qs.square && x.captured === 'q') : r.captured === undefined ? false : false); c.undo(); if (!win && !(r.captured === 'q')) { ok = false; break; } if (r.captured) { ok = false; break; } }
      c.undo(); if (ok) good.push(m);
    }
    if (!good.length || good.length > 2) continue;
    // ферзь ещё не под боем до хода (иначе задача тривиальна)
    const qsq = c.board().flat().find(p => p && p.type === 'q' && p.color === 'b').square; if (c.attackers(qsq, 'w').length) continue;
    if (seen.has(fb)) continue; seen.add(fb);
    const m0 = good[0]; c.move(m0); const rep = c.moves({ verbose: true })[0]; c.undo();
    out.push({ fen: c.fen(), line: [uci(m0), uci(rep)], accept: good.map(uci), theme: 'disc', r: 1050 + ri(350), chk: 0 }); n++;
  }
  return n;
}
genMate('ladder', 60); genMate('qmate', 60); const d = genDisc(50);
out.forEach((p, i) => p.id = 'm' + i);
fs.writeFileSync(new URL('../js/puzzles_motifs.js', import.meta.url), '// Сгенерировано tools/gen_motifs.mjs — мат двумя ладьями, мат ферзём, вскрытый шах\nexport const MOTIF_PUZZLES = ' + JSON.stringify(out) + ';\n');
console.log('ladder', out.filter(p => p.theme === 'ladder').length, 'qmate', out.filter(p => p.theme === 'qmate').length, 'disc', d);
