// ХОД КИДС — режим для детей 3–7 лет: крупные кнопки, голосовые подсказки, игры-знакомства с фигурами,
// наклейки вместо рейтинга, без онлайна и чатов. Выход — через «родительский замок».
import { mascotSVG } from './mascot.js';
import { mountCoach } from './coaches.js';
import { sfx } from './sound.js';
import { el, $, confetti, toast } from './ui.js';
import { openLesson } from './lesson.js';
import { speak } from './voice.js';
import * as store from './store.js';

const S = () => store.state();
const P = (s) => Object.fromEntries(s.split(' ').filter(Boolean).map(t => [t.slice(2), t.slice(0, 2)]));
const SQ = []; for (const f of 'abcdefgh') for (let r = 1; r <= 8; r++) SQ.push(f + r);
// a1 — тёмное поле: (номер вертикали 0..7 + номер горизонтали 1..8) нечётное → тёмное
const dark = SQ.filter(q => ('abcdefgh'.indexOf(q[0]) + +q[1]) % 2 === 1), light = SQ.filter(q => !dark.includes(q));
const STICKERS = ['🦄', '🐸', '🚀', '🌈', '🍉', '🦁', '🐳', '🍭', '⭐', '🐢', '🎈', '🦊', '🐼', '🍓', '🏰', '🐙', '🦋', '🌻', '🐝', '🎂'];
// игры (уроки) — короткие, по 4–6 заданий, всё озвучивается
export const GAMES = [
  { id: 'k-board', emoji: '🟫', color: '#ff9600', title: 'Волшебная доска', steps: [
    { t: 'say', pos: {}, text: 'Привет! Это шахматная доска. На ней есть светлые и тёмные клеточки.' },
    { t: 'tap', q: 'Нажми на светлую клеточку', pos: {}, a: light },
    { t: 'tap', q: 'А теперь — на тёмную клеточку', pos: {}, a: dark },
    { t: 'tap', q: 'Нажми на уголок доски', pos: {}, a: ['a1', 'a8', 'h1', 'h8'] },
    { t: 'tap', q: 'Нажми на светлую клеточку', pos: {}, a: light },
  ] },
  { id: 'k-names', emoji: '♞', color: '#ce82ff', title: 'Кто есть кто?', steps: [
    { t: 'say', pos: P('wKe1 wQd1 wRa1 wBc1 wNb1 wPe2'), text: 'Познакомься с фигурами! Король с крестиком, ферзь с короной, ладья — как башенка, слон, конь и маленькая пешка.' },
    { t: 'choice', q: 'Где конь?', opts: ['', ''], imgs: ['wN', 'wB'], a: 0 },
    { t: 'choice', q: 'Где башенка-ладья?', opts: ['', ''], imgs: ['wQ', 'wR'], a: 1 },
    { t: 'choice', q: 'Где король?', opts: ['', ''], imgs: ['wK', 'wP'], a: 0 },
    { t: 'choice', q: 'Где маленькая пешка?', opts: ['', ''], imgs: ['wB', 'wP'], a: 1 },
    { t: 'choice', q: 'Где ферзь?', opts: ['', ''], imgs: ['wQ', 'wN'], a: 0 },
  ] },
  { id: 'k-rook', emoji: '🏰', color: '#1cb0f6', title: 'Ладья едет прямо', steps: [
    { t: 'say', pos: P('wRd4'), marks: { hint: ['d1', 'd2', 'd3', 'd5', 'd6', 'd7', 'd8', 'a4', 'b4', 'c4', 'e4', 'f4', 'g4', 'h4'] }, text: 'Ладья ездит только прямо: вперёд, назад, влево и вправо. Как машинка по дорожке!' },
    { t: 'stars', q: 'Собери звёздочку', pos: P('wRa1'), stars: ['a6'] },
    { t: 'stars', q: 'Собери звёздочку', pos: P('wRa1'), stars: ['f1'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wRa1'), stars: ['a5', 'e5'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wRh8'), stars: ['c8', 'c3', 'h3'] },
  ] },
  { id: 'k-bishop', emoji: '🎩', color: '#58cc02', title: 'Слон ходит наискосок', steps: [
    { t: 'say', pos: P('wBd4'), marks: { hint: ['a1', 'b2', 'c3', 'e5', 'f6', 'g7', 'h8', 'a7', 'b6', 'c5', 'e3', 'f2', 'g1'] }, text: 'Слон ходит наискосок — по клеточкам одного цвета, как будто скользит с горки.' },
    { t: 'stars', q: 'Собери звёздочку', pos: P('wBc1'), stars: ['f4'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wBc1'), stars: ['e3', 'g5'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wBa1'), stars: ['d4', 'f2'] },
  ] },
  { id: 'k-knight', emoji: '🐴', color: '#e66fd2', title: 'Конь прыгает буквой Г', steps: [
    { t: 'say', pos: P('wNd4'), marks: { hint: ['c6', 'e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5'] }, text: 'Конь прыгает буквой «Г»: два шага прямо и один вбок. И он умеет перепрыгивать через других!' },
    { t: 'stars', q: 'Прыгни к звёздочке', pos: P('wNb1'), stars: ['c3'] },
    { t: 'stars', q: 'Прыгни к звёздочке', pos: P('wNg1'), stars: ['f3'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wNb1'), stars: ['c3', 'e4'] },
  ] },
  { id: 'k-queen', emoji: '👑', color: '#ffc800', title: 'Ферзь — самая сильная', steps: [
    { t: 'say', pos: P('wQd4'), text: 'Ферзь умеет ходить и прямо, как ладья, и наискосок, как слон. Она самая сильная!' },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wQd1'), stars: ['d6', 'g3'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wQa1'), stars: ['h8', 'h2'] },
    { t: 'stars', q: 'Съешь все пешки', pos: P('wQd1 bPd5 bPa5 bPa8'), eat: true },
  ] },
  { id: 'k-king', emoji: '🤴', color: '#ff4b4b', title: 'Король шагает', steps: [
    { t: 'say', pos: P('wKe4'), marks: { hint: ['d3', 'd4', 'd5', 'e3', 'e5', 'f3', 'f4', 'f5'] }, text: 'Король — самый важный. Он ходит медленно: всего на одну клеточку в любую сторону.' },
    { t: 'stars', q: 'Дойди до звёздочки', pos: P('wKe1'), stars: ['e3'] },
    { t: 'stars', q: 'Собери все звёздочки', pos: P('wKd4'), stars: ['e5', 'f5'] },
  ] },
  { id: 'k-pawn', emoji: '🐣', color: '#2ec4b6', title: 'Пешка идёт вперёд', steps: [
    { t: 'say', pos: P('wPe2'), text: 'Пешка ходит только вперёд, на одну клеточку. А с самого начала может шагнуть сразу на две!' },
    { t: 'stars', q: 'Дойди до звёздочки', pos: P('wPe2'), stars: ['e4'] },
    { t: 'stars', q: 'Дойди до звёздочки', pos: P('wPa3'), stars: ['a5'] },
    { t: 'say', pos: P('wPe4 bPd5'), arrows: [['e4', 'd5', 'r']], text: 'А съедает пешка не прямо, а наискосок — вот так!' },
    { t: 'stars', q: 'Съешь пешкой чёрную пешку', pos: P('wPe4 bPd5'), eat: true },
  ] },
  { id: 'k-eat', emoji: '🍪', color: '#ff9600', title: 'Обжорка', steps: [
    { t: 'say', pos: P('wRa1 bPa6 bPf6'), text: 'Давай поиграем в обжорку: съешь все чёрные фигурки!' },
    { t: 'stars', q: 'Съешь все чёрные фигурки', pos: P('wRa1 bPa6 bPf6'), eat: true },
    { t: 'stars', q: 'Съешь все чёрные фигурки', pos: P('wBc1 bPe3 bPg5'), eat: true },
    { t: 'stars', q: 'Съешь все чёрные фигурки', pos: P('wNb1 bPc3 bPe4'), eat: true },
    { t: 'stars', q: 'Съешь все чёрные фигурки', pos: P('wQd1 bPd5 bPg8 bPa5'), eat: true },
  ] },
  { id: 'k-start', emoji: '🎉', color: '#ce82ff', title: 'Расставь армию', steps: [
    { t: 'say', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', text: 'Так фигуры стоят в начале игры. Впереди — пешки, как солдатики. Сзади — главные фигуры.' },
    { t: 'tap', q: 'Нажми на белого короля', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', a: ['e1'] },
    { t: 'tap', q: 'Нажми на белого ферзя', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', a: ['d1'] },
    { t: 'tap', q: 'Нажми на любую ладью-башенку', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', a: ['a1', 'h1', 'a8', 'h8'] },
    { t: 'tap', q: 'Нажми на любого коня', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', a: ['b1', 'g1', 'b8', 'g8'] },
  ] },
  { id: 'k-check', emoji: '🛡️', color: '#1cb0f6', title: 'Спаси короля', steps: [
    { t: 'say', pos: P('wKe1 bRe8'), arrows: [['e8', 'e1', 'r']], text: 'Если на короля нападают — это «шах». Королю нужно убежать в безопасное место!' },
    { t: 'move', q: 'Убеги королём от ладьи', fen: 'k3r3/8/8/8/8/8/8/4K3 w - - 0 1', accept: ['e1d1', 'e1f1', 'e1d2', 'e1f2'] },
    { t: 'move', q: 'Убеги королём от слона', fen: 'k7/8/8/b7/8/8/8/4K3 w - - 0 1', accept: ['e1e2', 'e1f1', 'e1f2', 'e1d1'] },
  ] },
];
export function kidsOn() { return !!S().kidsMode; }
export function setKids(on) { const s = S(); s.kidsMode = !!on; if (on) { s.settings.voice = true; } store.save(); }
function stickers() { return S().kidStickers || []; }
function giveSticker() { const s = S(); const have = new Set(stickers()); const left = STICKERS.filter(x => !have.has(x)); const st = left.length ? left[Math.floor(Math.random() * left.length)] : STICKERS[Math.floor(Math.random() * STICKERS.length)]; s.kidStickers = [...stickers(), st]; store.save(); return st; }
// родительский замок: простой пример, который ребёнок 3–7 лет не решит
function parentGate(onOk) {
  const a = 6 + Math.floor(Math.random() * 7), b = 4 + Math.floor(Math.random() * 6);
  const box = el(`<div class="modal-back"><div class="modal kids-gate"><h2>Для родителей</h2><p>Сколько будет <b>${a} × ${b}</b>?</p><input class="txt-in" inputmode="numeric" data-in><div class="row"><button class="btn gray" style="flex:1" data-c>Отмена</button><button class="btn" style="flex:1" data-ok>Выйти из КИДС</button></div></div></div>`);
  document.body.appendChild(box); $('[data-c]', box).onclick = () => box.remove(); $('[data-in]', box).focus();
  $('[data-ok]', box).onclick = () => { if (+$('[data-in]', box).value === a * b) { box.remove(); onOk(); } else { toast('Неверно'); box.remove(); } };
}
export function renderKids({ onExit }) {
  document.querySelector('.kids')?.remove();
  const s = S(); const done = s.kidDone || {};
  const root = el(`<div class="kids">
    <header class="kids-top"><div class="kids-logo">ХОД <span>КИДС</span></div><div class="kids-stk">🏅 ${stickers().length}</div><button class="kids-lock" data-lock aria-label="Для родителей">🔒</button></header>
    <div class="kids-hero"><div class="kids-guide" data-g></div><div class="kids-bubble" data-say>Привет, малыш! Выбирай игру!</div></div>
    <div class="kids-grid">${GAMES.map((g, i) => `<button class="kids-card ${done[g.id] ? 'done' : ''}" style="--c:${g.color}" data-k="${i}"><span class="ke">${g.emoji}</span><b>${g.title}</b>${done[g.id] ? `<i>${done[g.id]}</i>` : ''}</button>`).join('')}</div>
    <div class="kids-album"><h3>Мои наклейки</h3><div>${stickers().length ? stickers().map(x => `<span>${x}</span>`).join('') : '<p>Проходи игры — и получай наклейки!</p>'}</div></div>
  </div>`);
  document.body.appendChild(root);
  const guide = mountCoach($('[data-g]', root), 'kapa', 120); guide.act('hello', 1800);
  setTimeout(() => speak('Привет! Выбирай игру!'), 400);
  $('[data-lock]', root).onclick = () => parentGate(() => { setKids(false); root.remove(); onExit && onExit(); });
  root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    sfx.tap(); const g = GAMES[+b.dataset.k];
    openLesson({ title: g.title, steps: g.steps, mode: 'lesson', onDone: () => {
      const st = giveSticker(); const ss = S(); ss.kidDone = { ...(ss.kidDone || {}), [g.id]: st }; store.save(); confetti(80); sfx.complete();
      renderKids({ onExit }); const r2 = document.querySelector('.kids');
      r2.querySelector('[data-say]').innerHTML = `Ура! Ты получил наклейку ${st}`; speak('Ура! Молодец! Держи наклейку!');
    } });
  });
  return root;
}
