// Игра против бота Хопа (Stockfish с ограничением силы)
import { Board } from './board.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx, unlockAudio } from './sound.js';
import { el, $, modal, confetti, sleep, confirmBox } from './ui.js';
import { game, uciMove, legalDests, VAL } from './rules.js';
import { bestMove } from './engine.js';
import * as store from './store.js';
import { saveGame } from './friends.js';
import { openAnalysis } from './analysis.js';
import { pickLine } from './hop.js';
import { speak } from './voice.js';

const LEVELS = [
  { n: 1, elo: 250, skill: 0, depth: 1, rand: .4 }, { n: 2, elo: 400, skill: 0, depth: 1, rand: .2 },
  { n: 3, elo: 550, skill: 1, depth: 2, rand: .08 }, { n: 4, elo: 700, skill: 3, depth: 3 },
  { n: 5, elo: 900, skill: 5, time: 100 }, { n: 6, elo: 1150, skill: 8, time: 200 },
  { n: 7, elo: 1450, skill: 12, time: 400 }, { n: 8, elo: 1800, skill: 16, time: 700 }, { n: 9, elo: 2200, skill: 20, time: 1000 },
];
let cfg = { level: 1, color: 'w' };

export function renderPlay(v, { onRated, go } = {}) {
  const s = store.state();
  if (!cfg._init) { cfg = { level: Math.max(0, LEVELS.findIndex(l => l.elo >= s.rating) - 1), color: 'w', _init: true }; }
  const p = el(`<div class="page">
    <div class="row">${mascotSVG('cheer', { size: 110 })}<div><h2>Сыграй с Хопом</h2><p class="muted" style="margin:6px 0 0">Выбери силу бота и цвет фигур. Партии влияют на твой рейтинг.</p></div></div>
    <button class="tile big" style="--c:var(--blue);--cd:var(--blue-d)" data-online><div class="ti">⚡</div><div><b>Онлайн с людьми</b><br><span>Соперник в реальном времени · рейтинг ${s.onlineRating || Math.max(400, s.rating)}</span></div></button>
    <div class="cap">Сила бота</div>
    <div class="levels" style="grid-template-columns:repeat(5,1fr)">${LEVELS.map((l, i) => `<button class="lvl ${i === cfg.level ? 'sel' : ''}" data-l="${i}">${l.n}<div class="muted" style="font-size:11px">~${l.elo}</div></button>`).join('')}</div>
    <div class="cap">Цвет</div>
    <div class="choices two" style="padding:0">
      <button class="choice center ${cfg.color === 'w' ? 'sel' : ''}" data-c="w"><img src="assets/pieces/cburnett/wK.svg"><span>Белые</span></button>
      <button class="choice center ${cfg.color === 'b' ? 'sel' : ''}" data-c="b"><img src="assets/pieces/cburnett/bK.svg"><span>Чёрные</span></button>
    </div>
    <button class="btn wide" data-start>Играть</button>
    <div class="card row">${icon('rating', 32)}<div>Твой рейтинг в партиях: <b>${s.rating}</b><br><span class="muted">Побед: ${s.stats.wins} из ${s.stats.games}</span></div></div>
  </div>`);
  v.appendChild(p);
  p.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { sfx.tap(); cfg.level = +b.dataset.l; p.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('sel', x === b)); });
  p.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sfx.tap(); cfg.color = b.dataset.c; p.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('sel', x === b)); });
  $('[data-online]', p).onclick = () => { sfx.tap(); go && go('online'); };
  $('[data-start]', p).onclick = () => { unlockAudio(); v.innerHTML = ''; startGame(v, onRated); };
}

function startGame(v, onRated) {
  const L = LEVELS[cfg.level], me = cfg.color, s = store.state();
  const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const root = el(`<div class="play-layout">
    <div class="board-col" style="display:flex;flex-direction:column;gap:10px">
      <div class="play-bar"><div class="player"><div class="av">${mascotSVG('happy', { size: 34 })}</div><div>Хоп <span class="muted">· уровень ${L.n}</span></div></div><div class="muted" data-cap="bot"></div></div>
      <div data-board></div>
      <div class="play-bar"><div class="player"><div class="av">${icon('profile', 30)}</div><div>${s.name || 'Ты'} <span class="muted">· ${s.rating}</span></div></div><div class="muted" data-cap="me"></div></div>
    </div>
    <div class="side">
      <div class="speech" style="padding:0 12px" data-say>${mascotSVG('wave', { size: 64 })}<div class="bubble">Удачи! ${me === 'w' ? 'Твой ход.' : 'Я хожу первым.'}</div></div>
      <div class="moves" data-moves></div>
      <div class="row" style="padding:0 12px;flex-wrap:wrap">
        <button class="btn gray sm" data-a="undo" title="Взять ход назад">${icon('undo')}</button>
        <button class="btn gray sm" data-a="hint" title="Подсказка">${icon('bulb')}</button>
        <button class="btn gray sm" data-a="flip" title="Перевернуть доску">${icon('flip')}</button>
        <button class="btn gray sm" data-a="resign" title="Сдаться" style="--fg:var(--red)">${icon('flag')}</button>
        <button class="btn gray sm" data-a="exit">Выйти</button>
      </div>
    </div></div>`);
  v.appendChild(root);
  const b = new Board($('[data-board]', root), { orientation: me });
  b.set(ch.fen(), false);
  let over = false, thinking = false, hints = 0;
  b.premove = { color: me, active: () => !over && (thinking || ch.turn() !== me) };
  const say = (mood, text) => { speak(text); $('[data-say]', root).innerHTML = `${mascotSVG(mood, { size: 64 })}<div class="bubble">${text}</div>`; };
  const kingSq = (c) => { for (const r of ch.board()) for (const p of r) if (p && p.type === 'k' && p.color === c) return p.square; };
  const caps = () => {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 }; const cur = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    for (const r of ch.board()) for (const p of r) if (p && p.type !== 'k') cur[p.color][p.type]++;
    const lost = (c) => Object.entries(start).flatMap(([t, n]) => Array(Math.max(0, n - cur[c][t])).fill(t));
    const mat = (c) => Object.entries(cur[c]).reduce((a, [t, n]) => a + VAL[t] * n, 0);
    const diff = mat(me) - mat(me === 'w' ? 'b' : 'w');
    const show = (c, sign) => lost(c).map(t => `<img src="assets/pieces/cburnett/${c}${t.toUpperCase()}.svg" style="width:18px;height:18px;margin-right:-6px">`).join('') + (sign > 0 ? ` <b>+${sign}</b>` : '');
    $('[data-cap="me"]', root).innerHTML = show(me === 'w' ? 'b' : 'w', diff);
    $('[data-cap="bot"]', root).innerHTML = show(me, -diff);
  };
  const movesList = () => { const h = ch.history(); let out = ''; for (let i = 0; i < h.length; i += 2) out += `<span><b>${i / 2 + 1}.</b> ${h[i]} ${h[i + 1] || ''}</span>`; const m = $('[data-moves]', root); m.innerHTML = out; m.scrollTop = 1e6; };
  const sync = (m, anim = true) => { b.set(ch.fen(), anim); b.setMarks({ last: m ? [m.from, m.to] : [], check: ch.inCheck() ? kingSq(ch.turn()) : null }); b.arrows([]); movesList(); caps(); };
  b.setDests((sq) => { if (over || thinking || ch.turn() !== me) return []; const p = ch.get(sq); return p && p.color === me ? legalDests(ch, sq) : []; });
  b.onMove = async (f, t, pr) => {
    const m = uciMove(ch, f + t + (pr || '')); if (!m) return;
    ch.inCheck() ? sfx.check() : m.captured ? sfx.capture() : sfx.move(); sync(m);
    if (m.captured && VAL[m.captured] >= 3) say('wow', pickLine('botOuch'));
    else if (Math.random() < .12) say('think', pickLine('botThink'));
    if (end()) return; botMove();
  };
  async function botMove() {
    thinking = true; await sleep(300);
    let mv;
    try { if (L.rand && Math.random() < L.rand) { const ms = ch.moves({ verbose: true }); const x = ms[Math.floor(Math.random() * ms.length)]; mv = x.from + x.to + (x.promotion || ''); await sleep(250); } else { const r = await bestMove(ch.fen(), { skill: L.skill, movetime: L.time || 100, depth: L.depth }); mv = r.move; } }
    catch { mv = fallback(); }
    if (over) return;
    const m = uciMove(ch, mv) || uciMove(ch, fallback()); thinking = false;
    if (!m) return;
    ch.inCheck() ? sfx.check() : m.captured ? sfx.capture() : sfx.move(); sync(m);
    if (ch.inCheck()) say('cheer', pickLine('botCheck'));
    else if (m.captured && VAL[m.captured] >= 3) say('happy', pickLine('botTake'));
    if (!end()) setTimeout(() => b.runPremove(), 60);
  }
  function fallback() { // простой выбор: лучшее взятие или случайный ход
    const ms = ch.moves({ verbose: true }); let best = null, bv = -1;
    for (const m of ms) { const v2 = (m.captured ? VAL[m.captured] * 10 - VAL[m.piece] : 0) + Math.random(); if (v2 > bv) { bv = v2; best = m; } }
    return best ? best.from + best.to + (best.promotion || '') : null;
  }
  function end() {
    if (!ch.isGameOver()) return false;
    over = true; let res = 0.5, title = 'Ничья', mood = 'happy';
    if (ch.isCheckmate()) { res = ch.turn() === me ? 0 : 1; title = res ? 'Победа! Мат!' : 'Мат. Хоп победил'; mood = res ? 'sad' : 'cheer'; }
    else if (ch.isStalemate()) title = 'Пат — ничья';
    finishGame(res, title, mood);
    return true;
  }
  function finishGame(res, title, mood) {
    over = true;
    const exp = 1 / (1 + Math.pow(10, (L.elo - s.rating) / 400)); const k = s.stats.games < 5 ? 32 : 20;
    const delta = hints ? Math.min(0, Math.round(k * (res - exp))) : Math.round(k * (res - exp));
    s.rating = Math.max(100, s.rating + delta); s.stats.games++; if (res === 1) s.stats.wins++;
    store.addXP(res === 1 ? 15 : 5); s.gems += res === 1 ? 10 : 2; store.save();
    saveGame(ch.history({ verbose: true }).map(x => x.from + x.to + (x.promotion || '')), me, me === 'w' ? (s.name || 'Ты') : `Хоп (ур. ${L.n})`, me === 'b' ? (s.name || 'Ты') : `Хоп (ур. ${L.n})`, res === 1 ? (me === 'w' ? '1-0' : '0-1') : res === 0 ? (me === 'w' ? '0-1' : '1-0') : '½-½', 'bot');
    onRated && onRated();
    say(mood, res === 1 ? 'Ты меня обыграл! Отличная партия.' : res === 0 ? 'Хорошая игра! Посмотри, где была ошибка, и попробуй ещё.' : 'Ничья — тоже результат!');
    res === 1 ? (sfx.complete(), confetti()) : sfx.fail();
    const m = modal(`<div style="text-align:center">${mascotSVG(res === 1 ? 'sad' : 'cheer', { size: 120 })}</div><h2 style="text-align:center">${title}</h2>
      <p class="muted" style="text-align:center">Рейтинг: <b>${s.rating}</b> (${delta >= 0 ? '+' : ''}${delta})${hints ? ' · с подсказками рейтинг не растёт' : ''}</p>
      <button class="btn blue wide" data-an>Анализ партии</button><button class="btn wide" data-again>Ещё партию</button><button class="btn gray wide" data-close>Посмотреть доску</button>`);
    m.el.querySelector('[data-an]').onclick = () => { m.close(); openAnalysis({ moves: ch.history({ verbose: true }).map(x => x.from + x.to + (x.promotion || '')), me, white: me === 'w' ? (s.name || 'Ты') : 'Хоп', black: me === 'b' ? (s.name || 'Ты') : 'Хоп' }); };
    m.el.querySelector('[data-again]').onclick = () => { m.close(); v.innerHTML = ''; startGame(v, onRated); };
  }
  root.querySelectorAll('[data-a]').forEach(x => x.onclick = async () => {
    const a = x.dataset.a; sfx.tap();
    if (a === 'flip') b.flip();
    if (a === 'undo' && !over && !thinking) { b.clearPremoves(); ch.undo(); if (ch.turn() !== me) ch.undo(); const h = ch.history({ verbose: true }); sync(h[h.length - 1], true); hints++; }
    if (a === 'hint' && !over && !thinking && ch.turn() === me) { say('think', 'Хмм… смотри на стрелку.'); try { const r = await bestMove(ch.fen(), { movetime: 500 }); b.arrows([{ from: r.move.slice(0, 2), to: r.move.slice(2, 4), c: 'b' }]); hints++; } catch { say('sad', 'Движок недоступен.'); } }
    if (a === 'resign' && !over && await confirmBox('Сдаться?', 'Сдаться')) finishGame(0, 'Ты сдался', 'happy');
    if (a === 'exit') { if (over || ch.history().length < 2 || await confirmBox('Выйти из партии? Она будет засчитана как поражение.', 'Выйти')) { if (!over && ch.history().length >= 2) finishGame(0, 'Партия прервана', 'happy'); v.innerHTML = ''; renderPlay(v, { onRated }); } }
  });
  caps();
  if (me === 'b') botMove();
}
