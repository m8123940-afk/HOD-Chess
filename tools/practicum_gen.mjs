// Модуль «Практикум»: много разделов с разными типами заданий.
// Задания строятся автоматически из проверенных позиций (задачи ХОД) и случайных расстановок,
// ответы вычисляются правилами шахмат — ошибиться в ответе нельзя. Генератор детерминированный (seed).
import { PUZZLES } from '../js/puzzles.js';
import { game, uciMove, answerAsk, checkGoal, starsPar } from '../js/rules.js';

const FILES = 'abcdefgh';
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng('hod-practicum-5.6');
const pick = (a) => a[Math.floor(R() * a.length)];
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const sqs = () => { const o = []; for (const f of FILES) for (let r = 1; r <= 8; r++) o.push(f + r); return o; };
const NAME = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' };
const NAMEG = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя', k: 'короля' };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const side = (fen) => fen.split(' ')[1];

// Позиции-источники: стартовые позиции задач и позиции после первого хода решения
const BASE = shuffle(PUZZLES.filter(p => p.fen && p.line && p.line.length)).slice(0, 700);
const AFTER = BASE.map(p => { const g = game(p.fen); const m = uciMove(g, p.line[0]); return m ? { fen: g.fen(), mate: g.isCheckmate(), check: g.inCheck(), src: p } : null; }).filter(Boolean);
const pieces = (g, color) => g.board().flat().filter(x => x && (!color || x.color === color));

// ---------- генераторы шагов ----------
function genCheckYesNo(n) {
  const yes = AFTER.filter(x => x.check && !x.mate), no = AFTER.filter(x => !x.check);
  return Array.from({ length: n }, (_, i) => { const x = pick(i % 2 ? yes : no); return { t: 'yesno', q: `Сейчас ход ${side(x.fen) === 'w' ? 'белых' : 'чёрных'}. Их королю объявлен шах?`, fen: x.fen, ask: { check: true }, why: 'Проверь все фигуры соперника: бьёт ли какая-нибудь по полю короля?' }; });
}
function genMateYesNo(n) {
  const yes = AFTER.filter(x => x.mate), no = AFTER.filter(x => x.check && !x.mate);
  return Array.from({ length: n }, (_, i) => { const x = pick(i % 2 ? yes : no); return { t: 'yesno', q: 'Это мат?', fen: x.fen, ask: { mate: true }, why: 'Мат — это шах, от которого нельзя защититься: ни уйти королём, ни закрыться, ни взять атакующую фигуру.' }; });
}
function genFindCheck(n) {
  const out = []; for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); if (g.inCheck()) continue; const checks = g.moves({ verbose: true }).filter(m => { const h = game(p.fen); h.move(m); return h.inCheck() && !h.isCheckmate(); }); if (checks.length < 1 || checks.length > 6) continue; out.push({ t: 'move', q: 'Объяви шах', fen: p.fen, goal: 'check' }); }
  return out;
}
function genFree(n) {
  const out = []; for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); if (g.inCheck()) continue; const ok = g.moves({ verbose: true }).filter(m => checkGoal(p.fen, m.from + m.to + (m.promotion || ''), { goal: 'free' })); if (ok.length !== 1 && ok.length !== 2) continue; out.push({ t: 'move', q: 'Забери фигуру, которую соперник оставил без защиты', fen: p.fen, goal: 'free' }); }
  return out;
}
function genDefended(n) {
  const out = []; let flip = 0;
  for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); const c = side(p.fen);
    const cand = pieces(g, c).filter(x => x.type !== 'k'); if (!cand.length) continue; const x = pick(cand);
    const ans = answerAsk(p.fen, { defended: x.square }); if (+ans !== flip % 2) continue; flip++;
    out.push({ t: 'yesno', q: `Есть ли защита у фигуры на ${x.square} (${NAME[x.type]})?`, fen: p.fen, ask: { defended: x.square }, why: 'Посмотри, может ли какая-нибудь своя фигура встать на это поле, если там съедят.' });
  }
  return out;
}
function genAttacked(n) {
  const out = []; let flip = 0;
  for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); const me = side(p.fen), them = me === 'w' ? 'b' : 'w';
    const cand = pieces(g, me).filter(x => x.type !== 'k'); if (!cand.length) continue; const x = pick(cand);
    const ans = answerAsk(p.fen, { attacked: x.square, by: them }); if (+ans !== flip % 2) continue; flip++;
    out.push({ t: 'yesno', q: `Нападает ли соперник на ${NAMEG[x.type]} ${x.square}?`, fen: p.fen, ask: { attacked: x.square, by: them }, why: 'Проверь каждую фигуру соперника: ладьи и ферзь — по линиям, слоны — по диагоналям, конь — буквой «Г», пешки — наискосок вперёд.' });
  }
  return out;
}
function genCanMove(n) {
  const out = []; let flip = 0;
  for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); const me = side(p.fen);
    const ps = pieces(g, me).filter(x => x.type !== 'p'); if (!ps.length) continue; const x = pick(ps);
    const legal = g.moves({ square: x.square, verbose: true }).map(m => m.to);
    let to;
    if (flip % 2) { if (!legal.length) continue; to = pick(legal); }
    else { // «похожий» ход, который нельзя сделать: геометрически возможный, но запрещённый (связка, шах, своя фигура)
      const geo = sqs().filter(s => s !== x.square && !legal.includes(s) && reach(x.type, x.square, s)); if (!geo.length) continue; to = pick(geo);
      const occ = g.get(to); if (occ && occ.color === me) continue; }
    const ask = { canMove: x.square + to }; const ans = answerAsk(p.fen, ask); if (+ans !== flip % 2) continue; flip++;
    out.push({ t: 'yesno', q: `Может ли ${NAME[x.type]} ${x.square} пойти на ${to}?`, fen: p.fen, ask, why: 'Мешать могут фигуры на пути, шах своему королю или связка.' });
  }
  return out;
}
function reach(t, a, b) { const dx = Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), dy = Math.abs(+a[1] - +b[1]);
  if (t === 'n') return dx * dy === 2; if (t === 'b') return dx === dy; if (t === 'r') return !dx || !dy; if (t === 'q') return dx === dy || !dx || !dy; if (t === 'k') return dx <= 1 && dy <= 1; return false; }
function genMaterial(n) {
  const out = []; let k = 0;
  for (const p of shuffle(BASE)) { if (out.length >= n) break; const g = game(p.fen); const sum = (c) => pieces(g, c).reduce((a, x) => a + VAL[x.type], 0);
    const d = sum('w') - sum('b'); const a = d > 0 ? 0 : d < 0 ? 1 : 2; if (a !== k % 3 && R() < .7) continue; k++;
    out.push({ t: 'choice', q: 'Посчитай материал: пешка 1, конь и слон 3, ладья 5, ферзь 9. У кого больше?', fen: p.fen, opts: ['У белых', 'У чёрных', 'Поровну'], a, why: `Белые: ${sum('w')}, чёрные: ${sum('b')}.` });
  }
  return out;
}
function genCountMoves(n) {
  const out = [];
  for (let tries = 0; out.length < n && tries < 500; tries++) {
    const t = pick(['n', 'b', 'r', 'q', 'k']); const sq = pick(sqs()); const ks = t === 'k' ? null : pick(sqs().filter(s => s !== sq && !reach('k', s, sq)));
    const pos = { [sq]: 'w' + t.toUpperCase() }; if (ks) pos[ks] = 'wK';
    const fen = mapFen(pos); const g = game(fen); const cnt = g.moves({ square: sq }).length; if (!cnt) continue;
    const opts = shuffle([cnt, cnt + (R() < .5 ? 1 : 2), Math.max(1, cnt - (R() < .5 ? 1 : 2))].filter((v, i, a) => a.indexOf(v) === i)); if (opts.length < 3) continue;
    out.push({ t: 'choice', q: `Сколько ходов у фигуры ${NAME[t]} на ${sq}?`, fen, opts: opts.map(String), a: opts.indexOf(cnt), why: `Всего ходов: ${cnt}.` });
  }
  return out;
}
function genStars(t, n, eat = false) {
  const out = [];
  for (let tries = 0; out.length < n && tries < 800; tries++) {
    const from = pick(sqs()); const k = eat ? 3 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3);
    const goals = shuffle(sqs().filter(s => s !== from)).slice(0, k);
    if (t === 'b' && goals.some(s => ((s.charCodeAt(0) + +s[1]) % 2) !== ((from.charCodeAt(0) + +from[1]) % 2))) continue;
    const pos = { [from]: 'w' + t.toUpperCase() }; if (eat) goals.forEach(s => pos[s] = 'bP');
    const par = starsPar(pos, from, goals); if (!(par > 0 && par <= (eat ? 9 : 8))) continue;
    out.push(eat ? { t: 'stars', q: `Съешь все пешки ${NAME[t] === 'ладья' ? 'ладьёй' : NAME[t] === 'ферзь' ? 'ферзём' : NAME[t] === 'слон' ? 'слоном' : NAME[t] === 'конь' ? 'конём' : 'королём'}`, pos, eat: true } : { t: 'stars', q: 'Собери все звёзды', pos, stars: goals });
  }
  return out;
}
function genWhereIs(n) {
  return Array.from({ length: n }, () => { const t = pick(['n', 'b', 'r', 'q', 'k', 'p']); const c = pick(['w', 'b']); const sq = pick(sqs().filter(s => t !== 'p' || (s[1] !== '1' && s[1] !== '8')));
    const pos = { [sq]: c + t.toUpperCase() }; const extra = pick(sqs().filter(s => s !== sq)); pos[extra] = (c === 'w' ? 'b' : 'w') + pick(['N', 'B', 'R']);
    return { t: 'tap', q: `Нажми на поле, где стоит ${c === 'w' ? 'белый' : 'чёрный'} ${t === 'p' ? 'пешка' : NAME[t]}`.replace('белый пешка', 'белая пешка').replace('чёрный пешка', 'чёрная пешка').replace('белый ладья', 'белая ладья').replace('чёрный ладья', 'чёрная ладья'), pos, a: [sq] }; });
}
function genTapSquare(n) { return Array.from({ length: n }, () => { const s = pick(sqs()); return { t: 'tap', q: `Нажми на поле ${s}`, pos: {}, a: [s] }; }); }
function genMate1(n) { return shuffle(PUZZLES.filter(p => p.theme === 'mate1')).slice(0, n).map(p => ({ t: 'line', pid: p.id })); }
function genTheme(th, n) { return shuffle(PUZZLES.filter(p => th.includes(p.theme))).slice(0, n).map(p => ({ t: 'line', pid: p.id })); }
function mapFen(pos) { let s = ''; for (let r = 8; r >= 1; r--) { let e = 0; for (const f of FILES) { const p = pos[f + r]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } s += p[0] === 'w' ? p[1] : p[1].toLowerCase(); } if (e) s += e; if (r > 1) s += '/'; } return s + ' w - - 0 1'; }

// ---------- сборка разделов ----------
const say = (text, mood = 'teach', extra = {}) => ({ t: 'say', mood, text, ...extra });
let LID = 0;
const L = (title, steps) => ({ id: 'l-pr-' + (++LID), title, steps: steps.filter(Boolean) });
const U = (id, title, mascot, guide, lessons) => ({ id: 'u-pr-' + id, title, mascot, guide, lessons: lessons.filter(l => l.steps.filter(s => s.t !== 'say').length >= 3) });
const mix = (...lists) => shuffle(lists.flat());

export const PRACTICUM_MODULE = { id: 'm7', title: 'Практикум', color: 'orange', units: [
  U('coords', 'Тренажёр координат', 'teach', ['Буква — вертикаль (a–h), цифра — горизонталь (1–8).', 'Белые всегда начинают снизу: поле a1 — тёмное, в левом нижнем углу.'], [
    L('Найди поле', [say('Разогрев: найди поля по названию. Сначала буква, потом цифра!'), ...genTapSquare(8)]),
    L('Где стоит фигура?', [say('Теперь наоборот: найди, где стоит нужная фигура.'), ...genWhereIs(8)]),
    L('Скоростной круг', mix(genTapSquare(5), genWhereIs(5))) ]),
  U('rook-route', 'Маршруты ладьи', 'think', ['Ладья проходит всю линию за один ход.', 'Иногда выгоднее сначала встать на нужную горизонталь, а потом — на вертикаль.'], [
    L('Звёзды для ладьи', [say('Собери звёзды за как можно меньше ходов.'), ...genStars('r', 5)]), L('Ладья-обжора', [say('Съешь все пешки. Пешки не убегают!'), ...genStars('r', 4, true)]) ]),
  U('bishop-route', 'Маршруты слона', 'cool', ['Слон ходит только по диагоналям и всегда остаётся на полях одного цвета.'], [
    L('Звёзды для слона', genStars('b', 6)), L('Слон-обжора', genStars('b', 4, true)) ]),
  U('knight-route', 'Прыжки коня', 'wow', ['Конь ходит буквой «Г» и перепрыгивает через фигуры.', 'Каждым ходом конь меняет цвет поля.'], [
    L('Звёзды для коня', [say('Конь — самая хитрая фигура. Не торопись!'), ...genStars('n', 5)]), L('Конь-обжора', genStars('n', 4, true)), L('Длинные маршруты', genStars('n', 4)) ]),
  U('queen-route', 'Маршруты ферзя', 'proud', ['Ферзь ходит как ладья и слон вместе.'], [
    L('Звёзды для ферзя', genStars('q', 6)), L('Ферзь-обжора', genStars('q', 5, true)) ]),
  U('king-route', 'Прогулки короля', 'happy', ['Король ходит на одно поле в любую сторону.', 'В эндшпиле король — сильная фигура: веди его вперёд!'], [
    L('Звёзды для короля', genStars('k', 6)), L('Король-обжора', genStars('k', 4, true)) ]),
  U('count', 'Сколько ходов?', 'think', ['Фигура в центре обычно контролирует больше полей, чем в углу.'], [
    L('Считаем ходы', [say('Посчитай, сколько ходов есть у фигуры. Центр — сила!'), ...genCountMoves(7)]), L('Ещё подсчёт', genCountMoves(7)) ]),
  U('material', 'Подсчёт материала', 'teach', ['Пешка — 1, конь и слон — 3, ладья — 5, ферзь — 9.', 'Перед разменом всегда считай, что отдаёшь и что получаешь.'], [
    L('Кто впереди?', [say('Сложи ценность фигур каждой стороны и сравни.'), ...genMaterial(6)]), L('Быстрый подсчёт', genMaterial(6)) ]),
  U('check-see', 'Видишь шах?', 'wow', ['Шах — нападение на короля. На шах надо ответить сразу.'], [
    L('Шах или нет?', [say('Посмотри на короля того, чей ход. Его кто-нибудь атакует?'), ...genCheckYesNo(8)]), L('Найди шах', genFindCheck(7)), L('Смешанный', mix(genCheckYesNo(4), genFindCheck(4))) ]),
  U('mate-see', 'Мат или нет?', 'cheer', ['Чтобы проверить мат, ищи три защиты: уйти, закрыться, взять.'], [
    L('Мат или не мат', [say('Внимательно: король может уйти, закрыться или взять нападающего?'), ...genMateYesNo(8)]), L('Поставь мат', genMate1(7)) ]),
  U('attack-see', 'Под ударом', 'think', ['Перед каждым ходом спрашивай себя: что сейчас атакует соперник?'], [
    L('Нападают или нет?', [say('Найди все нападения соперника — это главный навык против зевков.'), ...genAttacked(8)]), L('Ещё внимательнее', genAttacked(8)) ]),
  U('defend-see', 'Защищена ли фигура?', 'teach', ['Защищённую фигуру нельзя забрать даром.', 'Незащищённые фигуры — главная цель тактики.'], [
    L('Защищена?', [say('Фигура защищена, если своя фигура может встать на её поле после размена.'), ...genDefended(8)]), L('Проверка защиты', genDefended(8)) ]),
  U('legal', 'Можно ли так сходить?', 'think', ['Нельзя ходить так, чтобы свой король оказался под шахом.', 'Связанная с королём фигура не может уйти с линии.'], [
    L('Правильный ход?', [say('Каждая фигура ходит по-своему — и есть ещё запреты из-за шаха и связки.'), ...genCanMove(8)]), L('Хитрые запреты', genCanMove(8)) ]),
  U('free', 'Бесплатные фигуры', 'cheer', ['Если фигура соперника не защищена — забери её!', 'Но сначала убедись, что твою фигуру не съедят в ответ.'], [
    L('Забери даром', [say('Соперник зевнул фигуру. Найди её!'), ...genFree(7)]), L('Ещё зевки', genFree(7)) ]),
  U('tactics-mix', 'Тактический микс', 'cool', ['Шахи, взятия, угрозы — проверяй в таком порядке.'], [
    L('Микс 1', genTheme(['fork', 'hanging', 'capture'], 8)), L('Микс 2', genTheme(['check', 'tactic', 'fork'], 8)), L('Микс 3', genTheme(['mate1', 'hanging', 'fork', 'disc'], 8)) ]),
  U('mates-mix', 'Матовый марафон', 'proud', ['Перебирай все шахи — среди них часто прячется мат.'], [
    L('Мат в 1: марафон', genMate1(10)), L('Мотивы мата', genTheme(['ladder', 'qmate'], 8)), L('Мат в 2: разминка', genTheme(['mate2'], 6)) ]),
  U('exam', 'Экзамен практикума', 'proud', ['Здесь всё вперемешку — покажи, чему научился!'], [
    L('Экзамен: внимание', mix(genCheckYesNo(3), genAttacked(3), genDefended(3))),
    L('Экзамен: тактика', mix(genFree(3), genFindCheck(3), genMate1(3))),
    L('Экзамен: фигуры', mix(genStars('n', 2), genCountMoves(3), genMaterial(3))) ]),
].filter(u => u.lessons.length) };
