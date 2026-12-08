globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { PUZZLES } = await import('../js/puzzles.js');
const { variant } = await import('../js/variants.js');
const { game, uciMove } = await import('../js/rules.js');
let bad = 0, n = 0;
for (const p of PUZZLES) for (const k of [1, 2, 3]) {
  const v = variant(p, k); if (v === p) continue; n++;
  const g = game(v.fen); if (!g) { bad++; console.log('fen', p.id, k); continue; }
  const g0 = game(p.fen);
  // каждый ход линии легален и даёт ту же характеристику (мат/шах/взятие)
  for (let i = 0; i < v.line.length; i++) {
    const m0 = uciMove(g0, p.line[i]), m = uciMove(g, v.line[i]);
    if (!m || !m0 || m.san.replace(/[a-h1-8]/g, '') !== m0.san.replace(/[a-h1-8]/g, '')) { bad++; console.log('line', p.id, k, i, m0 && m0.san, m && m.san); break; }
  }
  for (const a of v.accept) if (!uciMove(game(v.fen), a)) { bad++; console.log('acc', p.id, k, a); }
}
console.log('variants', n, 'bad', bad);
