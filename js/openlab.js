// Тренажёр дебютов и гамбитов: вся база Lichess (≈3900 линий, CC0) — поиск, просмотр, заучивание за любой цвет,
// повторение по интервалам и доигрывание позиции против Stockfish.
import { Board } from './board.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, toast, sleep, confetti } from './ui.js';
import { game, uciMove, legalDests } from './rules.js';
import { bestMove } from './engine.js';
import * as store from './store.js';

const S = () => store.state();
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
let DB = null;
export async function loadOpenings() {
  if (DB) return DB;
  const r = await fetch('js/data/openings_db.json'); const j = await r.json();
  DB = j.list.map(([eco, fam, v, san], i) => ({ i, eco, fam, v, san, moves: san.split(' '), key: eco + '|' + san }));
  return DB;
}
// название позиции по уже сделанным ходам (самое длинное совпадение)
export function nameOf(sans) {
  if (!DB) return null; const s = sans.join(' '); let best = null;
  for (const o of DB) if ((s === o.san || s.startsWith(o.san + ' ')) && (!best || o.moves.length > best.moves.length)) best = o;
  return best;
}
const isGambit = (o) => /гамбит|Gambit/i.test(o.fam + ' ' + o.v);
// за кого учить: защиты — за чёрных, начала и атаки — за белых; гамбит — за того, кто жертвует
function defaultSide(o) {
  if (/защита/i.test(o.fam) && !/атака/i.test(o.v)) return 'b';
  if (/контргамбит/i.test(o.fam + o.v)) return 'b';
  return 'w';
}
const DAYS = [0, 1, 3, 7, 16, 35];
function prog(o) { return (S().openLab || {})[o.key] || null; }
function due(p) { if (!p) return false; return Date.now() >= (p.t || 0) + DAYS[Math.min(DAYS.length - 1, p.n || 0)] * 864e5; }
const stars = (p) => { const n = Math.min(3, p ? p.n || 0 : 0); return `<span class="ol-stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`; };

export async function renderOpenLab(v, { back }) {
  const p = el(`<div class="page ol">
    <div class="row"><button class="icon-btn" data-back aria-label="Назад">${icon('back')}</button><h2 style="margin:0">Дебюты и гамбиты</h2></div>
    <div class="card row" style="gap:12px">${mascotSVG('teach', { size: 70 })}<p style="margin:0" class="muted">Любой дебют из базы Lichess — почти 3900 линий. Выбери линию, посмотри её, а потом сыграй по памяти за свой цвет. Выученные линии будут возвращаться на повторение.</p></div>
    <input class="txt-in" data-q placeholder="Поиск: «сицилианская», «гамбит», «Najdorf», «C50»…" autocomplete="off">
    <div class="ol-chips" data-chips></div>
    <div data-list><div class="card row">${mascotSVG('think', { size: 56 })}<p>Загружаю базу дебютов…</p></div></div>
  </div>`);
  v.appendChild(p); $('[data-back]', p).onclick = back;
  let db; try { db = await loadOpenings(); } catch { $('[data-list]', p).innerHTML = '<div class="card">Не удалось загрузить базу дебютов. Проверь интернет.</div>'; return; }
  let chip = 'all', fam = null;
  const CH = [['all', 'Все'], ['gambit', 'Гамбиты'], ['e4', '1.e4'], ['d4', '1.d4'], ['other', 'Другие'], ['rep', '♥ Мой репертуар'], ['due', '⏰ Повторить']];
  const drawChips = () => { $('[data-chips]', p).innerHTML = CH.map(([k, t]) => `<button class="${k === chip ? 'on' : ''}" data-c="${k}">${t}${k === 'due' ? ` (${db.filter(o => due(prog(o))).length})` : ''}</button>`).join('');
    p.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { chip = b.dataset.c; fam = null; sfx.tap(); drawChips(); draw(); }); };
  const filt = () => {
    const q = $('[data-q]', p).value.trim().toLowerCase(); const rep = new Set(S().openRep || []);
    return db.filter(o => (chip === 'all' || (chip === 'gambit' && isGambit(o)) || (chip === 'e4' && o.moves[0] === 'e4') || (chip === 'd4' && o.moves[0] === 'd4') || (chip === 'other' && !['e4', 'd4'].includes(o.moves[0])) || (chip === 'rep' && rep.has(o.key)) || (chip === 'due' && due(prog(o))))
      && (!q || (o.fam + ' ' + o.v + ' ' + o.eco + ' ' + o.san).toLowerCase().includes(q)));
  };
  function draw() {
    const L = filt(); const box = $('[data-list]', p);
    if (!L.length) { box.innerHTML = `<div class="card row">${mascotSVG('think', { size: 56 })}<p class="muted" style="margin:0">${chip === 'rep' ? 'Нажми ♥ у линии, чтобы добавить её в свой репертуар.' : chip === 'due' ? 'Сейчас нечего повторять — молодец!' : 'Ничего не найдено.'}</p></div>`; return; }
    const q = $('[data-q]', p).value.trim();
    if (!fam && !q && !['rep', 'due'].includes(chip)) { // список семейств
      const g = new Map(); for (const o of L) { if (!g.has(o.fam)) g.set(o.fam, []); g.get(o.fam).push(o); }
      const arr = [...g.entries()].sort((a, b) => b[1].length - a[1].length);
      box.innerHTML = `<div class="cap">${arr.length} дебютов · ${L.length} линий</div><div class="card" style="padding:4px 16px">${arr.map(([f, list]) => { const learned = list.filter(o => prog(o)).length; const root = list.reduce((a, o) => o.moves.length < a.moves.length ? o : a);
        return `<button class="list-item ol-fam" data-f="${encodeURIComponent(f)}"><span class="ol-eco">${root.eco}</span><div style="flex:1;min-width:0;text-align:left"><b>${f}</b><div class="muted ol-san">${fmtSan(root.moves)}</div></div><span class="muted" style="white-space:nowrap">${learned ? `<b style="color:var(--green)">${learned}</b>/` : ''}${list.length}</span></button>`; }).join('')}</div>`;
      box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fam = decodeURIComponent(b.dataset.f); sfx.tap(); draw(); window.scrollTo(0, 0); });
      return;
    }
    const list = (fam ? L.filter(o => o.fam === fam) : L).slice().sort((a, b) => a.moves.length - b.moves.length).slice(0, 300);
    const rep = new Set(S().openRep || []);
    box.innerHTML = `${fam ? `<button class="btn ghost sm" data-up>← Все дебюты</button><h3 style="margin:10px 0 4px">${fam}</h3>` : ''}<div class="card" style="padding:4px 16px">${list.map(o => `<div class="list-item"><div style="flex:1;min-width:0;cursor:pointer" data-o="${o.i}"><b>${o.v || 'Основная линия'}</b> ${isGambit(o) ? '<span class="tag" style="background:var(--orange-l);color:var(--orange-d)">гамбит</span>' : ''}<div class="muted ol-san">${o.eco} · ${fmtSan(o.moves)}</div>${!fam ? `<div class="muted" style="font-size:12px">${o.fam}</div>` : ''}</div>${stars(prog(o))}<button class="icon-btn ol-heart ${rep.has(o.key) ? 'on' : ''}" data-h="${o.i}" aria-label="В репертуар">♥</button><button class="btn sm" data-o="${o.i}">Учить</button></div>`).join('')}</div>`;
    box.querySelector('[data-up]')?.addEventListener('click', () => { fam = null; draw(); });
    box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => openTrainer(db[+b.dataset.o], () => { drawChips(); draw(); }));
    box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const o = db[+b.dataset.h]; const s = S(); s.openRep = s.openRep || []; const k = s.openRep.indexOf(o.key); if (k >= 0) s.openRep.splice(k, 1); else s.openRep.push(o.key); store.save(); b.classList.toggle('on'); sfx.tap(); });
  }
  $('[data-q]', p).oninput = () => { fam = null; draw(); };
  drawChips(); draw();
}
function fmtSan(m) { return m.map((x, i) => (i % 2 ? '' : (i / 2 + 1) + '.') + x).join(' '); }

export function openTrainer(o, onClose) {
  let side = defaultSide(o);
  const root = el(`<div class="lesson ol-tr">
    <div class="lesson-top"><button class="icon-btn" data-x aria-label="Закрыть">${icon('close')}</button><div class="lesson-title">${o.fam}</div><div style="width:44px"></div></div>
    <div class="lesson-body"><div class="ol-wrap">
      <div class="ol-board"><div data-b></div></div>
      <div class="ol-side">
        <div class="coach" data-say></div>
        <div class="ol-name"><span class="ol-eco">${o.eco}</span> <b>${o.v || 'Основная линия'}</b></div>
        <div class="ol-moves" data-ml></div>
        <div class="seg" data-side><button data-s="w">Учить за белых</button><button data-s="b">Учить за чёрных</button></div>
        <div class="ol-btns">
          <button class="btn blue" data-m="watch">▶ Смотреть</button>
          <button class="btn" data-m="learn">Учить с подсказками</button>
          <button class="btn purple" data-m="test">Проверка по памяти</button>
          <button class="btn gray" data-m="play">Доиграть против движка</button>
        </div>
      </div></div></div></div>`);
  document.body.appendChild(root);
  let alive = true, mode = null, ply = 0, errs = 0, ch = game(START), token = 0;
  const close = () => { alive = false; token++; root.remove(); onClose && onClose(); };
  $('[data-x]', root).onclick = close;
  const b = new Board($('[data-b]', root), { orientation: side }); b.set(START, false); b.enabled = false;
  const say = (mood, html) => { $('[data-say]', root).innerHTML = `${mascotSVG(mood, { size: 60 })}<div class="bubble">${html}</div>`; };
  const ucis = []; { const t = game(START); for (const s of o.moves) { const m = t.move(s); ucis.push(m.from + m.to + (m.promotion || '')); } }
  function moves() { $('[data-ml]', root).innerHTML = o.moves.map((x, i) => `${i % 2 ? '' : `<span class="mno">${i / 2 + 1}.</span>`}<span class="ol-mv ${i < ply ? 'done' : ''} ${i === ply - 1 ? 'cur' : ''} ${mode === 'test' && i >= ply ? 'hid' : ''}" data-k="${i}">${mode === 'test' && i >= ply ? '•••' : x}</span>`).join(' '); }
  function setSide(s) { side = s; root.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x.dataset.s === s)); b.flip(s); }
  root.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { sfx.tap(); setSide(x.dataset.s); reset(); say('happy', `Учим за ${side === 'w' ? 'белых' : 'чёрных'}. Выбери режим.`); });
  setSide(side);
  function reset() { token++; ply = 0; errs = 0; ch = game(START); b.set(START, false); b.setMarks({ last: [] }); b.arrows([]); b.enabled = false; moves(); }
  function step(animate = true) { const m = uciMove(ch, ucis[ply]); ply++; b.set(ch.fen(), animate); b.setMarks({ last: [m.from, m.to] }); m.captured ? sfx.capture() : sfx.move(); moves(); comment(); }
  function comment() {
    const nm = nameOf(o.moves.slice(0, ply)); const last = o.moves[ply - 1];
    if (nm) say(ply === o.moves.length ? 'cheer' : 'teach', `<b>${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'} ${last}</b> — ${nm.fam}${nm.v ? ', ' + nm.v : ''}.`);
  }
  // соперник отвечает по линии сам
  async function auto(tk) { while (alive && tk === token && ply < ucis.length && (ply % 2 === 0 ? 'w' : 'b') !== side) { await sleep(450); if (tk !== token) return; step(); } if (ply >= ucis.length) done(); else b.enabled = true; }
  async function done() {
    b.enabled = false; if (mode === 'watch') return say('happy', 'Это вся линия. Теперь нажми «Учить с подсказками» или «Проверка по памяти».');
    if (mode === 'play') return;
    const s = S(); s.openLab = s.openLab || {}; const pr = s.openLab[o.key] || { n: 0 };
    if (mode === 'test' && errs === 0) { pr.n = (pr.n || 0) + 1; pr.t = Date.now(); s.openLab[o.key] = pr; store.addXP(10); store.save(); sfx.complete(); confetti(60);
      say('cheer', `Без единой ошибки! Линия выучена на ${'★'.repeat(Math.min(3, pr.n))}. Повторю её через ${DAYS[Math.min(DAYS.length - 1, pr.n)]} дн.`); }
    else if (mode === 'test') { pr.t = Date.now(); pr.n = Math.max(0, (pr.n || 0) - 1); s.openLab[o.key] = pr; store.save(); say('think', `Ошибок: ${errs}. Ещё разок — по памяти без ошибок даёт звезду.`); }
    else { if (!s.openLab[o.key]) { s.openLab[o.key] = { n: 0, t: Date.now() }; store.save(); } store.addXP(5); sfx.correct(); say('happy', 'Отлично! Теперь попробуй «Проверку по памяти» — без подсказок.'); }
  }
  b.setDests((sq) => { if (!b.enabled) return []; const pc = ch.get(sq); return pc && pc.color === ch.turn() ? legalDests(ch, sq) : []; });
  b.onMove = async (f, t, pr) => {
    const uci = f + t + (pr || '');
    if (mode === 'play') return playMove(uci);
    const want = ucis[ply];
    if (uci.slice(0, 4) === want.slice(0, 4)) { b.arrows([]); step(false); sfx.correct(); b.enabled = false; auto(token); return; }
    errs++; sfx.wrong(); b.set(ch.fen()); b.flash && b.flash(t, false);
    if (mode === 'learn' || errs % 2 === 0) { b.arrows([{ from: want.slice(0, 2), to: want.slice(2, 4), c: 'g' }]); say('think', `По этой линии здесь играют <b>${o.moves[ply]}</b>. Сделай этот ход.`); }
    else say('think', 'Не тот ход. Вспомни линию и попробуй ещё раз.');
  };
  async function playMove(uci) {
    const m = uciMove(ch, uci); if (!m) return; b.set(ch.fen(), false); b.setMarks({ last: [m.from, m.to] }); m.captured ? sfx.capture() : sfx.move(); b.enabled = false;
    if (ch.isGameOver()) return say('happy', ch.isCheckmate() ? 'Мат! Победа!' : 'Партия закончилась.');
    const tk = token; try { const r = await bestMove(ch.fen(), { skill: Math.max(0, Math.min(20, Math.round((S().rating - 400) / 90))), movetime: 400 }); if (tk !== token || !alive) return; const mm = uciMove(ch, r.move); b.set(ch.fen()); b.setMarks({ last: [mm.from, mm.to] }); mm.captured ? sfx.capture() : sfx.move(); } catch { say('sad', 'Движок недоступен.'); return; }
    if (ch.isGameOver()) return say('think', ch.isCheckmate() ? 'Мат… Разбери, где можно было сыграть лучше.' : 'Партия закончилась.');
    b.enabled = true;
  }
  root.querySelectorAll('[data-m]').forEach(x => x.onclick = async () => {
    sfx.tap(); mode = x.dataset.m; reset(); const tk = token;
    root.querySelectorAll('[data-m]').forEach(y => y.classList.toggle('active', y === x));
    if (mode === 'watch') { say('teach', 'Смотри внимательно — под каждым ходом я назову позицию.'); while (alive && tk === token && ply < ucis.length) { await sleep(900); if (tk !== token) return; step(); } if (tk === token) done(); return; }
    if (mode === 'play') { while (ply < ucis.length) step(false); say('happy', `Линия разыграна. Теперь играй за ${side === 'w' ? 'белых' : 'чёрных'} против Stockfish — проверь, понимаешь ли ты план.`); if (ch.turn() !== side) engineFirst(); else b.enabled = true; return; }
    say('teach', mode === 'learn' ? `Делай ходы за ${side === 'w' ? 'белых' : 'чёрных'}. Если ошибёшься — покажу стрелкой.` : 'Теперь по памяти: ходы скрыты. Без ошибок — получишь звезду.');
    moves(); auto(tk);
  });
  async function engineFirst() { const tk = token; try { const r = await bestMove(ch.fen(), { movetime: 400 }); if (tk !== token) return; const mm = uciMove(ch, r.move); b.set(ch.fen()); b.setMarks({ last: [mm.from, mm.to] }); sfx.move(); b.enabled = true; } catch {} }
  moves(); say('happy', `${o.fam}${o.v ? ' — ' + o.v : ''}. ${o.moves.length} ${o.moves.length < 5 ? 'хода' : 'ходов'}. Нажми «Смотреть», чтобы увидеть линию.`);
  return { close };
}
