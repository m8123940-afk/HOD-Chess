import { COURSE, flatNodes, QUICK_CHECK } from '../js/course.js';
import { PUZZLE_BY_ID, PUZZLES } from '../js/puzzles.js';
import { game, uciMove, answerAsk, findSolution, checkGoal, starsPar } from '../js/rules.js';
let bad = 0, n = 0;
const err = (id, i, msg) => { bad++; console.log('✗', id, '#' + i, msg); };
const ALL = [...COURSE.flatMap(m => m.units.flatMap(u => u.lessons)), { id: 'QUICK_CHECK', steps: QUICK_CHECK }];
for (const l of ALL) l.steps.forEach((s, i) => {
  if (s.fen && s.t === 'move' && s.goal && !['legal', 'save'].includes(s.goal) && game(s.fen).inCheck()) err(l.id, i, 'side to move is in check for goal ' + s.goal);
  n++;
  try {
    if (s.fen) { const g = game(s.fen); if (!g) err(l.id, i, 'bad fen'); }
    if (s.t === 'yesno') { const a = s.ask ? answerAsk(s.fen, s.ask) : s.a; if (typeof a !== 'boolean') err(l.id, i, 'no answer'); console.log('  yesno', l.id, i, s.q, '=>', a ? 'Да' : 'Нет'); }
    if (s.t === 'move') { const sol = s.accept && s.accept.length ? s.accept.find(x => uciMove(game(s.fen), x)) : findSolution(s.fen, s); if (!sol) err(l.id, i, 'no solution ' + s.q); else { const g = game(s.fen); const all = g.moves({ verbose: true }).filter(mm => checkGoal(s.fen, mm.from + mm.to + (mm.promotion || ''), s)).map(mm => mm.san); console.log('  move', l.id, i, s.q, '=>', all.join(',')); if (s.accept) s.accept.forEach(x => { if (!uciMove(game(s.fen), x)) err(l.id, i, 'illegal accept ' + x); }); } }
    if (s.t === 'stars') { const from = Object.keys(s.pos).find(k => s.pos[k][0] === 'w'); const goals = s.eat ? Object.keys(s.pos).filter(k => s.pos[k][0] === 'b') : s.stars; const p = starsPar(s.pos, from, goals); if (p > 20) err(l.id, i, 'stars unreachable'); else console.log('  stars', l.id, i, 'par', p); }
    if (s.t === 'line' && !s.pool && !PUZZLE_BY_ID[s.pid]) err(l.id, i, 'no puzzle');
    if (s.t === 'opening') { const g = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); s.moves.forEach(x => { if (!uciMove(g, x)) err(l.id, i, 'bad opening move ' + x); }); }
    if (s.t === 'play') { const g = game(s.fen); if (g.isGameOver()) err(l.id, i, 'play over'); }
    if (s.t === 'choice' && (s.a < 0 || s.a >= s.opts.length)) err(l.id, i, 'choice idx');
  } catch (e) { err(l.id, i, e.message); }
});
// мат в 2: полный перебор
function mateIn2(fen, first) { const g = game(fen); if (!uciMove(g, first)) return false; if (g.isCheckmate()) return true; const replies = g.moves({ verbose: true }); if (!replies.length) return false;
  return replies.every(r => { const h = game(g.fen()); h.move(r); return h.moves({ verbose: true }).some(x => { const k = game(h.fen()); k.move(x); return k.isCheckmate(); }); }); }
for (const p of PUZZLES) if (p.theme === 'mate2') { if (!mateIn2(p.fen, p.line[0])) err(p.id, 0, 'mate2 not forced: ' + p.line[0]); p.accept.forEach(a => { if (!mateIn2(p.fen, a)) err(p.id, 0, 'mate2 accept not forced: ' + a); }); }
// puzzles sanity
for (const p of PUZZLES) { const g = game(p.fen); if (!uciMove(g, p.line[0])) err(p.id, 0, 'puzzle illegal'); if (p.theme === 'mate1') { if (!g.isCheckmate()) err(p.id, 0, 'not mate'); } }
const nodes = flatNodes();
console.log('steps', n, 'bad', bad, 'nodes', nodes.length, 'units', COURSE.reduce((a, m) => a + m.units.length, 0));
