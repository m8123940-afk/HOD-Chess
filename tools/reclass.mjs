// Строгая перепроверка темы каждой задачи правилами (а не эвристикой генератора)
import { PUZZLES } from '../js/puzzles.js';
import { game, uciMove, isFork, isSafe, VAL } from '../js/rules.js';
import { writeFileSync } from 'fs';
const out = []; const cnt = {};
for (const p of PUZZLES) {
  const g = game(p.fen); const chk = g.inCheck();
  const accept = p.accept.filter(u => uciMove(game(p.fen), u));
  if (!accept.includes(p.line[0].slice(0, 4)) && !accept.includes(p.line[0])) accept.unshift(p.line[0]);
  let theme = p.theme;
  if (theme === 'mate1') { const a = game(p.fen); uciMove(a, p.line[0]); if (!a.isCheckmate()) continue; }
  else if (theme !== 'mate2') {
    const b = game(p.fen); const defBefore = (() => { const t = b.get(p.line[0].slice(2, 4)); return t ? b.attackers(t.square || p.line[0].slice(2, 4), t.color).length : 0; })();
    const m = uciMove(b, p.line[0]);
    if (isFork(b, m)) theme = 'fork';
    else if (m.captured && defBefore === 0) theme = 'hanging';
    else if (m.captured) theme = 'capture';
    else if (b.inCheck()) theme = 'check';
    else theme = 'tactic';
  }
  cnt[theme] = (cnt[theme] || 0) + 1;
  out.push({ ...p, accept, theme, chk: chk ? 1 : 0 });
}
console.log(cnt, out.length, 'in-check starts:', out.filter(p => p.chk).length);
writeFileSync('js/puzzles.js', '// Задачи из партий Stockfish; темы перепроверены правилами (tools/reclass.mjs)\nexport const PUZZLES = ' + JSON.stringify(out) + ';\nexport const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map(p => [p.id, p]));\n');
