// Смысловая проверка контента 5.7: детские игры, тренеры, новые задачи, наборы фигур, дебюты.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {} }), documentElement: { classList: { toggle() {} }, style: { setProperty() {} } } };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.speechSynthesis = undefined; globalThis.location = { hash: '', href: '' };
import fs from 'fs';
const { game, uciMove, starsPar, checkGoal } = await import('../js/rules.js');
const { GAMES } = await import('../js/kids.js');
const C = await import('../js/coaches.js');
const { TACT2 } = await import('../js/puzzles_tactics2.js');
const { PIECE_SETS } = await import('../js/board.js');
let bad = 0, n = 0; const err = (...a) => { bad++; console.log('✗', ...a); };
const isDark = (sq) => ('abcdefgh'.indexOf(sq[0]) + +sq[1]) % 2 === 1; // как в board.js: класс 'd'
const NAMES = { 'корол': 'k', 'ферз': 'q', 'ладь': 'r', 'башенк': 'r', 'кон': 'n', 'слон': 'b', 'пешк': 'p' };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const posToFen = (pos) => { const rows = []; for (let r = 8; r >= 1; r--) { let row = '', e = 0; for (const f of 'abcdefgh') { const p = pos[f + r]; if (p) { if (e) row += e; e = 0; row += p[0] === 'w' ? p[1] : p[1].toLowerCase(); } else e++; } rows.push(row + (e || '')); } return rows.join('/') + ' w - - 0 1'; };
for (const g of GAMES) g.steps.forEach((s, i) => {
  n++; const id = g.id + '#' + i; const fen = s.fen || (s.pos ? posToFen(s.pos) : null);
  const q = (s.q || s.text || '').toLowerCase();
  if (s.t === 'tap') {
    const ch = fen ? game(fen) : null;
    if (q.includes('светл') && !s.a.every(x => !isDark(x))) err(id, 'светлые клетки неверны');
    if (q.includes('тёмн') && !s.a.every(isDark)) err(id, 'тёмные клетки неверны');
    if (q.includes('светл') && s.a.length !== 32) err(id, 'не все светлые клетки');
    if (q.includes('тёмн') && s.a.length !== 32) err(id, 'не все тёмные клетки');
    if (q.includes('угол') && s.a.sort().join() !== 'a1,a8,h1,h8') err(id, 'углы');
    for (const [w, t] of Object.entries(NAMES)) if (q.includes(w) && ch) { const wantColor = q.includes('бел') ? 'w' : q.includes('чёрн') ? 'b' : null;
      for (const x of s.a) { const p = ch.get(x); if (!p || p.type !== t || (wantColor && p.color !== wantColor)) err(id, `на ${x} нет фигуры «${w}»`); }
      const all = []; for (const f of 'abcdefgh') for (let r = 1; r <= 8; r++) { const p = ch.get(f + r); if (p && p.type === t && (!wantColor || p.color === wantColor)) all.push(f + r); }
      if (q.includes('любо') && all.sort().join() !== [...s.a].sort().join()) err(id, 'перечислены не все подходящие клетки', all.join());
      break; }
  }
  if (s.t === 'choice' && s.imgs) { const pc = s.imgs[s.a][1].toLowerCase(); const w = Object.entries(NAMES).find(([w]) => q.includes(w)); if (!w || w[1] !== pc) err(id, 'картинка-ответ не совпадает с вопросом', s.q, s.imgs[s.a]);
    if (s.imgs.filter(x => x[1].toLowerCase() === pc).length !== 1) err(id, 'два правильных ответа'); }
  if (s.t === 'stars') { const from = Object.keys(s.pos).find(k => s.pos[k][0] === 'w'); const goals = s.eat ? Object.keys(s.pos).filter(k => s.pos[k][0] === 'b') : s.stars; const p = starsPar(s.pos, from, goals); if (!p || p > 12) err(id, 'звёзды недостижимы', p); }
  if (s.t === 'move') { const ch = game(s.fen); for (const a of s.accept) { const h = game(s.fen); if (!uciMove(h, a)) err(id, 'нелегальный ответ ' + a); else if (h.inCheck && 0) {} }
    if (q.includes('убеги')) { if (!ch.inCheck()) err(id, 'король не под шахом'); const all = ch.moves({ verbose: true }).map(m => m.from + m.to).sort(); if (all.join() !== [...s.accept].sort().join()) err(id, 'принимаются не все спасающие ходы', all.join()); } }
  if (s.marks && s.marks.hint && s.pos && s.text && /ладья|слон|конь|ферзь|король/i.test(s.text) && Object.keys(s.pos).length === 1) {
    const from = Object.keys(s.pos)[0]; const ch = game(posToFen(s.pos)); const d = ch.moves({ square: from, verbose: true }).map(m => m.to).sort();
    if (d.join() !== [...s.marks.hint].sort().join()) err(id, 'подсветка ходов фигуры неверна', d.join(), '≠', [...s.marks.hint].sort().join()); }
});
// тренеры: все события есть у всех, подстановки только {m} {b} {a}
const EV = ['hello', 'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inacc', 'mistake', 'miss', 'blunder', 'oppBlunder', 'forced', 'mate', 'sumGood', 'sumBad'];
for (const c of C.COACHES.filter(c => c.id !== 'hop')) for (const ev of EV) { n++; const l = C.coachLine(c.id, ev, { m: 'Nf3', b: 'e4', a: 80 }); if (!l) err('coach', c.id, 'нет фраз на', ev); else if (/\{|\}/.test(l)) err('coach', c.id, ev, 'не подставлено', l);
  if (['inacc', 'mistake', 'blunder', 'miss'].includes(ev) && l && !l.includes('e4')) err('coach', c.id, ev, 'не называет лучший ход', l); }
// задачи: вся линия легальна, ответы легальны, маты — маты
const lesson = fs.readFileSync('js/lesson.js', 'utf8');
for (const p of TACT2) { n++; const ch = game(p.fen); let ok = true; for (const u of p.line) if (!uciMove(ch, u)) { err(p.id, 'нелегальный ход ' + u); ok = false; break; }
  if (ok && /mate|backrank|smothered/.test(p.theme) && !ch.isCheckmate()) err(p.id, 'линия не заканчивается матом');
  for (const a of p.accept) if (!uciMove(game(p.fen), a)) err(p.id, 'нелегальный accept ' + a);
  if (p.line.length % 2 === 0) err(p.id, 'линия должна заканчиваться ходом решающего');
  if (!lesson.includes(`'${p.theme}'`)) err(p.id, 'нет текста задания для темы ' + p.theme); }
// наборы фигур
for (const [k] of PIECE_SETS) for (const c of 'wb') for (const t of 'KQRBNP') { n++; if (!fs.existsSync(`assets/pieces/${k}/${c}${t}.svg`)) err('pieces', k, c + t); }
// база дебютов
const db = JSON.parse(fs.readFileSync('js/data/openings_db.json', 'utf8')).list;
for (const o of db) { n++; const ch = game(START); for (const t of o[3].split(' ')) { let m; try { m = ch.move(t); } catch { m = null; } if (!m) { err('opening', o[1], o[2], t); break; } } }
console.log('проверок:', n, 'ошибок:', bad);
