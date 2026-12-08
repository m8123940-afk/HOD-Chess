// Автотесты логики (без браузера): node tools/test.mjs  (или npm test)
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
let fails = 0, n = 0; const ok = (c, msg) => { n++; if (!c) { fails++; console.log('✗', msg); } };
const { PUZZLES } = await import('../js/puzzles.js');
const { game, uciMove } = await import('../js/rules.js');
const { explainWrong } = await import('../js/explain.js');
const { variant } = await import('../js/variants.js');
const { ENDGAMES } = await import('../js/endgames.js').catch(() => ({ ENDGAMES: [] }));
// 1. все задачи: позиция легальна, первый ход легален, мат-задачи действительно матуют
const ids = new Set();
for (const p of PUZZLES) {
  ok(!ids.has(p.id), 'дубль id ' + p.id); ids.add(p.id);
  const g = game(p.fen); ok(g, 'fen ' + p.id); if (!g) continue;
  const m = uciMove(g, p.line[0]); ok(m, 'ход ' + p.id);
  if (['mate1', 'ladder', 'qmate'].includes(p.theme)) ok(g.isCheckmate(), 'мат в 1 ' + p.id);
  for (const a of p.accept || []) ok(uciMove(game(p.fen), a), 'accept ' + p.id);
}
// 2. варианты задач
for (const p of PUZZLES.slice(0, 300)) for (const k of [1, 2, 3]) { const v = variant(p, k); const g = game(v.fen); ok(g && uciMove(g, v.line[0]), 'вариант ' + p.id + ' ' + k); }
// 3. объяснение ошибок
const e1 = explainWrong('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a7', { mate: true }); ok(e1 && /не шах/.test(e1.text), 'мат: не шах');
const e2 = explainWrong('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'g1h1', { mate: false }); ok(e2 && e2.text && e2.reply, 'объяснение тихого хода');
const e3 = explainWrong('r5k1/5ppp/8/8/8/8/3Q1PPP/6K1 w - - 0 1', 'd2d8', {}); ok(e3 && /забирает/.test(e3.text), 'зевок ферзя');
// 4. эндшпили: позиции легальны
for (const e of ENDGAMES) ok(game(e.fen), 'эндшпиль ' + e.id);
console.log(`тестов: ${n}, ошибок: ${fails}`); process.exit(fails ? 1 : 0);
