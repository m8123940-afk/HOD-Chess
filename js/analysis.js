// Анализ партии: Stockfish на полной силе оценивает каждую позицию,
// ходы классифицируются по потере шансов на победу (как на Lichess).
import { Board } from './board.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, sleep } from './ui.js';
import { game, uciMove } from './rules.js';
import { analyse, newGame } from './engine.js';
import { pickLine } from './hop.js';
import { speak, stopSpeak } from './voice.js';
import { avatarSVG } from './avatar.js';
import { COACHES, coachId, mountCoach, coachLine } from './coaches.js';
import * as store from './store.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const cpOf = (e) => e.mate !== undefined ? (e.mate > 0 ? 10000 - e.mate * 10 : e.mate < 0 ? -10000 - e.mate * 10 : 0) : e.cp;
// шанс на победу белых 0..100 (формула Lichess)
const winPct = (cp, k = 0.00368208) => 50 + 50 * (2 / (1 + Math.exp(-k * Math.max(-1000, Math.min(1000, cp)))) - 1);
// Чем ниже рейтинг игроков, тем меньше перевес в пешках превращается в реальные шансы (так считает и chess.com):
// для точности берём «пологую» кривую для новичков и обычную (как на Lichess) для сильных игроков.
const kFor = (elo) => 0.00368208 * (0.55 + 0.45 * Math.min(1, Math.max(0, (elo || 1200)) / 2000));
const stdev = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
// Точность за партию — алгоритм Lichess: среднее взвешенное по «напряжённости» позиции + гармоническое среднее
// (гармоническое сильно наказывает за зевки — как и chess.com).
export function gameAccuracy(cps, color, elo) {
  const k = kFor(elo); const W = cps.map(c => winPct(c, k)); const n = W.length - 1; if (n < 1) return 100;
  const ws = Math.min(8, Math.max(2, Math.floor(n / 10)));
  const wins = []; for (let i = 0; i < Math.min(ws, n) - 2; i++) wins.push(W.slice(0, ws)); for (let i = 0; i + ws <= W.length; i++) wins.push(W.slice(i, i + ws));
  const wts = wins.map(w => Math.min(12, Math.max(0.5, stdev(w))));
  const accs = [], wt = [];
  for (let i = color === 'w' ? 0 : 1; i < n; i += 2) {
    const b = color === 'w' ? W[i] : 100 - W[i], a = color === 'w' ? W[i + 1] : 100 - W[i + 1];
    accs.push(Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * Math.max(0, b - a)) - 3.166924740191411 + 1)));
    wt.push(wts[i] ?? 1);
  }
  if (!accs.length) return 100;
  const wm = accs.reduce((x, y, j) => x + y * wt[j], 0) / wt.reduce((x, y) => x + y, 0);
  const hm = accs.length / accs.reduce((x, y) => x + 1 / Math.max(y, 0.001), 0);
  return Math.round((wm + hm) / 2 * 10) / 10;
}
const fmt = (e) => Math.abs(e.cp || 0) >= 10000 ? '#' : e.mate !== undefined ? (e.mate === 0 ? '#' : `M${Math.abs(e.mate)}`) : (e.cp > 0 ? '+' : '') + (e.cp / 100).toFixed(1);
// Классы ходов как на Chess.com
export const CLS = {
  brilliant: { t: 'Блестящий ход', c: '#1baca6', s: '!!' }, great: { t: 'Замечательный ход', c: '#5c8bb0', s: '!' },
  best: { t: 'Лучший ход', c: '#81b64c', s: '★' }, excellent: { t: 'Отличный ход', c: '#96bc4b', s: '👍' },
  good: { t: 'Хороший ход', c: '#95af8a', s: '✓' }, book: { t: 'Дебютный ход', c: '#a88865', s: '📖' },
  inacc: { t: 'Неточность', c: '#f7c631', s: '?!' }, mistake: { t: 'Ошибка', c: '#ffa459', s: '?' },
  miss: { t: 'Упущено', c: '#ff7769', s: '✕' }, blunder: { t: 'Зевок', c: '#fa412d', s: '??' }, forced: { t: 'Единственный ход', c: '#97a3ac', s: '→' },
};
const ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inacc', 'mistake', 'miss', 'blunder'];
export const clsIcon = (k, size = 20) => { const c = CLS[k]; return `<span class="cls-ic" style="--c:${c.c};width:${size}px;height:${size}px;font-size:${size * .55}px">${c.s}</span>`; };
// известные дебютные последовательности (из энциклопедии курса)
let BOOK = null;
async function book() {
  if (BOOK) return BOOK; BOOK = new Set();
  const add = (sans) => { const ch = game(START); let key = ''; for (const t of sans) { let m; try { m = ch.move(t); } catch { break; } if (!m) break; key += m.from + m.to + (m.promotion || '') + ' '; BOOK.add(key.trim()); } };
  try { const { loadOpenings } = await import('./openlab.js'); for (const o of await loadOpenings()) add(o.moves); } catch {} // вся база дебютов Lichess
  try { const { OPENING_GROUPS } = await import('./openings.js');
    for (const g of OPENING_GROUPS) for (const [, line] of g.lines) add(line.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/));
  } catch {} return BOOK;
}
const VALS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
// жертва: после хода сходившая фигура (не пешка) может быть взята с выгодой для соперника
function isSacrifice(fenBefore, uci) {
  const ch = game(fenBefore); const m = uciMove(ch, uci); if (!m || m.piece === 'p' || m.piece === 'k') return false;
  const gained = m.captured ? VALS[m.captured] : 0; const opp = ch.turn();
  let att = []; try { att = ch.attackers(m.to, opp); } catch { return false; }
  if (!att.length) return false;
  const cheapest = Math.min(...att.map(sq => VALS[ch.get(sq).type] || 9));
  let def = 0; try { def = ch.attackers(m.to, opp === 'w' ? 'b' : 'w').length; } catch {}
  const loss = def ? VALS[m.piece] - cheapest : VALS[m.piece];
  return loss - gained >= 2;
}
export function openAnalysis({ moves, me = 'w', whiteElo = null, blackElo = null, title = 'Разбор партии', white = 'Белые', black = 'Чёрные', startFen = START, whiteAv = null, blackAv = null }) {
  const root = el(`<div class="lesson an">
    <div class="lesson-top"><button class="icon-btn" data-x aria-label="Закрыть">${icon('close')}</button><div class="lesson-title">${title}</div><div style="width:44px"></div></div>
    <div class="lesson-body"><div class="an-wrap">
      <div class="an-left">
        <div class="an-player top" data-pt></div>
        <div class="an-board"><div class="evalbar"><i></i><span></span></div><div class="an-bwrap"><div data-b></div><div class="cls-badge" data-badge></div></div></div>
        <div class="an-player bottom" data-pb2></div>
      </div>
      <div class="an-side">
        <div class="an-panel">
          <div class="an-head">${icon('analysis', 22)} <b>Разбор партии</b><button class="coach-pick" data-cp>Тренер ▾</button></div>
          <div class="coach" data-say>${mascotSVG('think', { size: 64 })}<div class="bubble">Хоп изучает партию… <b data-prog>0%</b><div class="bar green" style="margin-top:8px"><i data-pbar style="width:0%"></i></div></div></div>
          <svg class="an-graph" data-g viewBox="0 0 300 70" preserveAspectRatio="none"></svg>
          <div data-sum></div>
          <div class="an-moves" data-ml></div>
          <div class="an-nav"><button class="btn gray sm" data-n="first" aria-label="В начало">⏮</button><button class="btn gray sm" data-n="prev" aria-label="Назад">◀</button><button class="btn sm" data-n="best" aria-label="Лучший ход">★ Лучший</button><button class="btn gray sm" data-n="next" aria-label="Вперёд">▶</button><button class="btn gray sm" data-n="last" aria-label="В конец">⏭</button><button class="btn gray sm" data-n="flip" aria-label="Перевернуть">${icon('flip')}</button></div>
        </div>
      </div></div></div></div>`);
  document.body.appendChild(root);
  let alive = true; const close = () => { stopSpeak(); alive = false; root.remove(); document.removeEventListener('keydown', keys); };
  $('[data-x]', root).onclick = close;
  const b = new Board($('[data-b]', root), { orientation: me }); b.enabled = false;
  const ch = game(startFen); const fens = [startFen], sans = [], played = [];
  for (const u of moves) { const m = uciMove(ch, u); if (!m) break; fens.push(ch.fen()); sans.push(m.san); played.push(m); }
  const N = played.length; const evals = new Array(N + 1).fill(null); let cur = N, results = null, showBest = false;
  const players = () => {
    const pl = (c) => `${avatarSVG(c === 'w' ? whiteAv : blackAv, 34)}<b>${c === 'w' ? white : black}</b>${results ? `<span class="acc-pill ${c}">${accOf(c)}</span>` : ''}`;
    $('[data-pt]', root).innerHTML = pl(b.orientation === 'w' ? 'b' : 'w'); $('[data-pb2]', root).innerHTML = pl(b.orientation);
  };
  b.set(fens[cur], false);
  let coach = coachId(), ctl = null;
  const say = (mood, html, talk = true, ev = null) => {
    if (talk) speak(html); const box = $('[data-say]', root);
    if (coach === 'hop') { ctl = null; box.innerHTML = `${mascotSVG(mood, { size: 64 })}<div class="bubble">${html}</div>`; return; }
    if (!ctl || !box.querySelector('.coach-rig')) { box.innerHTML = '<div class="coach-av"></div><div class="bubble"></div>'; ctl = mountCoach(box.firstChild, coach, 92); }
    box.querySelector('.bubble').innerHTML = html; ctl.act(ev || ({ sad: 'sumBad', cheer: 'best', wow: 'great', think: 'inacc', teach: 'explain' }[mood] || 'talk'));
  };
  $('[data-cp]', root).onclick = () => {
    const box = el(`<div class="modal-back"><div class="modal"><h2>Выбери тренера</h2><div class="coach-list">${COACHES.map(c => `<button class="coach-item ${c.id === coach ? 'on' : ''}" data-c="${c.id}"><div class="ci-av" data-av="${c.id}"></div><div><b>${c.name}</b><span>${c.role}</span><small>${c.desc}</small></div></button>`).join('')}</div><button class="btn gray wide" data-close>Закрыть</button></div></div>`);
    document.body.appendChild(box); box.querySelector('[data-close]').onclick = () => box.remove();
    box.querySelectorAll('[data-av]').forEach(d => { if (d.dataset.av === 'hop') d.innerHTML = mascotSVG('happy', { size: 64 }); else mountCoach(d, d.dataset.av, 64).act('hello', 1500); });
    box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { coach = b.dataset.c; const st = store.state(); st.settings.coach = coach; store.save(); box.remove(); ctl = null;
      if (results) show(cur); else say('happy', coachLine(coach, 'hello') || 'Хоп снова с тобой!', true, 'hello'); });
  };
  function setBar(e) {
    if (!e) return; const cp = cpOf(e); const p = winPct(cp);
    const bar = $('.evalbar', root); bar.classList.toggle('flip', b.orientation === 'b');
    $('.evalbar i', root).style.height = p + '%'; $('.evalbar span', root).textContent = fmt(e).replace('+', '');
    $('.evalbar span', root).className = cp >= 0 ? 'w' : 'b';
  }
  const legalUci = (fen, u) => { if (!u || u === '(none)') return false; const t = game(fen); return !!uciMove(t, u); };
  function badge(k, sq) {
    const bd = $('[data-badge]', root); if (!k || !sq) { bd.innerHTML = ''; return; }
    const [x, y] = b.xy(sq); bd.innerHTML = `<div style="left:${(x + 1) * 12.5}%;top:${y * 12.5}%">${clsIcon(k, 26)}</div>`;
  }
  function show(k, best = false) {
    cur = Math.max(0, Math.min(N, k)); showBest = best && cur > 0;
    const i = cur - 1, m = played[i], r = results && results[i];
    if (showBest && r && legalUci(fens[i], r.best)) { // как на Chess.com: позиция до хода и лучший ход
      b.set(fens[i]); b.setMarks({ last: [], check: null }); b.arrows([{ from: r.best.slice(0, 2), to: r.best.slice(2, 4), c: 'g' }]); badge(null);
      say('teach', `Лучше было <b>${r.bestSan}</b> — оценка ${fmt(evals[i])}. Нажми ▶, чтобы вернуться к партии.`);
    } else {
      b.set(fens[cur]); b.setMarks({ last: m ? [m.from, m.to] : [], check: null }); b.arrows([]);
      badge(r ? r.cls : null, m ? m.to : null);
      if (results && cur > 0) commentMove(i); else if (results && cur === 0) say('happy', 'Начальная позиция. Жми ▶ или стрелки на клавиатуре.', false);
    }
    root.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('cur', +x.dataset.i === cur - 1));
    const act = root.querySelector('[data-i].cur'); act && act.scrollIntoView({ block: 'nearest' });
    if (evals[cur]) setBar(evals[showBest ? cur - 1 : cur]);
    const bb = root.querySelector('[data-n=best]'); bb.disabled = !(r && ['inacc', 'mistake', 'blunder', 'miss', 'good', 'excellent'].includes(r.cls) && legalUci(fens[i], r.best));
    drawGraph();
  }
  function commentMove(i) {
    const r = results[i]; const m = played[i]; const no = Math.floor(i / 2) + 1 + (i % 2 ? '…' : '.');
    if (['inacc', 'mistake', 'blunder', 'miss'].includes(r.cls)) b.arrows([{ from: m.from, to: m.to, c: r.cls === 'blunder' ? 'r' : 'y' }]);
    const c = CLS[r.cls]; const mine = (i % 2 === 0 ? 'w' : 'b') === me;
    const why = { brilliant: 'Смелая жертва, и она работает!', great: 'Ты наказал ошибку соперника.', miss: 'Соперник ошибся, но ты не воспользовался шансом.', book: 'Это известный дебютный ход.', forced: 'Других ходов не было.' }[r.cls] || '';
    let txt = `${clsIcon(r.cls, 22)} <b>${no} ${m.san}</b> — <span style="color:${c.c};font-weight:900">${c.t}</span>. ${why} Оценка: <b>${fmt(evals[i + 1])}</b>.`;
    if (r.bestSan && ['inacc', 'mistake', 'blunder', 'miss'].includes(r.cls)) txt += ` Лучше: <b>${r.bestSan}</b> (нажми «★ Лучший»).`;
    if (r.missedMate) txt += ' Здесь был мат!';
    if (coach !== 'hop') { const ev = !mine && ['blunder', 'mistake', 'miss'].includes(r.cls) ? 'oppBlunder' : game(fens[i + 1]).isCheckmate() ? 'mate' : r.cls;
      const line = coachLine(coach, ev, { m: m.san, b: r.bestSan || '' });
      if (line) { say('happy', `${clsIcon(r.cls, 22)} <b>${no} ${m.san}</b> — <span style="color:${c.color || c.c};font-weight:900">${c.t}</span>. ${line} <span class="muted">Оценка: ${fmt(evals[i + 1])}</span>`, true, ev); return; } }
    if (['blunder', 'mistake', 'best', 'brilliant'].includes(r.cls)) txt += ' ' + pickLine(r.cls === 'blunder' ? (mine ? 'anBlunderMe' : 'anBlunderThem') : r.cls === 'mistake' ? 'anMistake' : 'anBest');
    say(r.cls === 'blunder' ? (mine ? 'sad' : 'wow') : ['best', 'brilliant', 'great'].includes(r.cls) ? 'cheer' : 'happy', txt);
  }
  function drawGraph() {
    const g = $('[data-g]', root); const pts = evals.map((e, i) => e ? [i / Math.max(1, N) * 300, 70 - winPct(cpOf(e)) / 100 * 70] : null).filter(Boolean);
    if (pts.length < 2) { g.innerHTML = ''; return; }
    const area = `M0,70 ` + pts.map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0]},70 Z`;
    const marks = results ? results.map((r, i) => ['mistake', 'blunder', 'miss', 'brilliant', 'great'].includes(r.cls) && evals[i + 1] ? `<circle cx="${(i + 1) / N * 300}" cy="${70 - winPct(cpOf(evals[i + 1])) / 100 * 70}" r="3.4" fill="${CLS[r.cls].c}" stroke="#fff" stroke-width="1"/>` : '').join('') : '';
    const x = cur / Math.max(1, N) * 300;
    g.innerHTML = `<rect width="300" height="70" fill="#403d39"/><path d="${area}" fill="#fff"/><line x1="0" y1="35" x2="300" y2="35" stroke="#888" stroke-width=".6"/><line x1="${x}" y1="0" x2="${x}" y2="70" stroke="#81b64c" stroke-width="2"/>${marks}`;
  }
  $('[data-g]', root).onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * N)); };
  root.querySelectorAll('[data-n]').forEach(x => x.onclick = () => { const n = x.dataset.n; sfx.tap();
    if (n === 'flip') { b.flip(); players(); show(cur, showBest); return; }
    if (n === 'best') { show(cur, !showBest); return; }
    show(n === 'first' ? 0 : n === 'last' ? N : n === 'prev' ? (showBest ? cur : cur - 1) : (showBest ? cur : cur + 1)); });
  const keys = (e) => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', keys);
  function movesList() {
    let h = '<div class="mv-grid">';
    for (let i = 0; i < N; i += 2) {
      const cell = (j) => { if (j >= N) return '<span></span>'; const r = results && results[j]; return `<button class="mv" data-i="${j}">${r && !['good', 'excellent'].includes(r.cls) ? clsIcon(r.cls, 16) : ''}<span>${sans[j]}</span></button>`; };
      h += `<span class="mno">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}`;
    }
    $('[data-ml]', root).innerHTML = h + '</div>'; root.querySelectorAll('[data-i]').forEach(x => x.onclick = () => show(+x.dataset.i + 1));
  }
  movesList(); players();
  const side = (s) => results.filter((_, i) => (i % 2 === 0) === (s === 'w'));
  let ACC = {}; const accOf = (s) => ACC[s] ?? 100;
  const count = (s, c) => side(s).filter(x => x.cls === c).length;
  const perf = (s) => {
    const a = accOf(s), r = side(s); if (r.length < 6) return null;
    const T = [[0, 100], [70, 150], [75, 500], [80, 950], [85, 1400], [90, 1850], [94, 2300], [97, 2700], [100, 3000]]; // сверено с оценками chess.com
    let e = 100; for (let k = 1; k < T.length; k++) if (a <= T[k][0]) { const [x0, y0] = T[k - 1], [x1, y1] = T[k]; e = y0 + (y1 - y0) * (a - x0) / (x1 - x0); break; }
    e -= Math.min(300, count(s, 'blunder') * 60 + count(s, 'mistake') * 20 + count(s, 'miss') * 15);
    if (r.length < 15) e = e * .85 + 100;
    return Math.max(100, Math.round(e / 25) * 25);
  };
  // анализ
  (async () => {
    try { await newGame(); } catch { say('sad', 'Движок не запустился. Анализ недоступен в этом браузере.'); return; }
    const BK = await book();
    const depth = N > 80 ? 14 : 16, movetime = N > 80 ? 1200 : 1800; // глубже, чем раньше: меньше «невидимых» хороших ходов
    for (let i = 0; i <= N && alive; i++) {
      const g2 = game(fens[i]);
      if (g2.isCheckmate()) evals[i] = { cp: g2.turn() === 'w' ? -10000 : 10000, mate: 0 };
      else if (g2.isStalemate() || g2.isInsufficientMaterial()) evals[i] = { cp: 0, move: null };
      else {
        let e = await analyse(fens[i], { depth, movetime, multipv: 2 });
        if (!legalUci(fens[i], e.move)) e = await analyse(fens[i], { depth, movetime, multipv: 2 }); // защита от устаревшего ответа движка
        if (!legalUci(fens[i], e.move)) e.move = null;
        evals[i] = e;
      }
      const p = Math.round((i + 1) / (N + 1) * 100);
      const pe = $('[data-prog]', root); if (pe) { pe.textContent = p + '%'; $('[data-pbar]', root).style.width = p + '%'; }
      if (i === cur) setBar(evals[i]); drawGraph();
    }
    if (!alive) return;
    let key = '', inBook = true; const W = (i) => winPct(cpOf(evals[i]));
    results = played.map((m, i) => {
      const mover = i % 2 === 0 ? 1 : -1; const uci = m.from + m.to + (m.promotion || '');
      const before = mover > 0 ? W(i) : 100 - W(i), after = mover > 0 ? W(i + 1) : 100 - W(i + 1);
      const loss = Math.max(0, before - after);
      const best = evals[i].move; const isBest = best && uci === best;
      key += uci + ' '; inBook = inBook && BK.has(key.trim());
      let cls = loss > 20 ? 'blunder' : loss > 10 ? 'mistake' : loss > 5 ? 'inacc' : loss > 3.5 ? 'good' : 'excellent';
      if (isBest || loss <= 0.5) cls = 'best';
      // «Упущено»: соперник только что ошибся, а ты не наказал
      const prev = i > 0 ? Math.max(0, (mover > 0 ? 100 - W(i - 1) : W(i - 1)) - (mover > 0 ? 100 - W(i) : W(i))) : 0; // сколько соперник потерял прошлым ходом
      if (prev > 10 && ['inacc', 'mistake', 'blunder'].includes(cls) && before >= 60 && after < 85) cls = 'miss';
      // «Замечательный»: единственный хороший ход — второй по силе ход заметно хуже (как Great Move на chess.com)
      const sec = evals[i].second; if (cls === 'best' && sec && !inBook) {
        const s2 = mover > 0 ? winPct(cpOf(sec)) : 100 - winPct(cpOf(sec)); const capt = m.captured && prev > 10 && VALS[m.captured] >= 3;
        if (before - s2 >= 20 && after >= 45 && before < 90 && !capt && !m.san.includes('+')) cls = 'great';
      }
      if (cls === 'best' && after >= 50 && before < 97 && isSacrifice(fens[i], uci)) cls = 'brilliant';
      if (inBook && loss < 5) cls = 'book';
      if (game(fens[i]).moves().length === 1) cls = 'forced';
      let bestSan = null; if (best) { const t = game(fens[i]); const mm = uciMove(t, best); bestSan = mm && mm.san; }
            return { cls, loss, best, bestSan, missedMate: evals[i].mate !== undefined && evals[i].mate * mover > 0 && cpOf(evals[i + 1]) * mover < 5000 };
    });
    const cps = evals.map(cpOf); ACC = { w: gameAccuracy(cps, 'w', whiteElo || blackElo), b: gameAccuracy(cps, 'b', blackElo || whiteElo) };
    const tbl = `<div class="an-sum2">
      <div class="an-acc2"><div><span>${white}</span><b class="acc-box w">${accOf('w')}</b></div><div class="lbl">Точность</div><div><span>${black}</span><b class="acc-box b">${accOf('b')}</b></div></div>
      <div class="an-acc2"><div><b class="elo-box">${perf('w') || '—'}</b></div><div class="lbl">Рейтинг партии</div><div><b class="elo-box">${perf('b') || '—'}</b></div></div>
      <div class="cls-table">${ORDER.map(k => `<div class="ct-row"><b style="color:${CLS[k].c}">${count('w', k)}</b><span>${clsIcon(k, 20)} ${CLS[k].t}</span><b style="color:${CLS[k].c}">${count('b', k)}</b></div>`).join('')}</div></div>`;
    $('[data-sum]', root).innerHTML = tbl;
    movesList(); players();
    const myAcc = accOf(me), myBl = count(me, 'blunder'), myPerf = perf(me);
    if (coach !== 'hop') say('happy', `Готово! ${coachLine(coach, myAcc >= 80 ? 'sumGood' : 'sumBad', { a: myAcc })}${myPerf ? ` Ты играл примерно на <b>${myPerf}</b>.` : ''}`, true, myAcc >= 80 ? 'sumGood' : 'sumBad'); else
    say(myAcc >= 85 ? 'cheer' : myBl ? 'think' : 'happy', `Готово! Твоя точность — <b>${myAcc}%</b>${myPerf ? `, ты играл примерно на <b>${myPerf}</b>` : ''}. ${count(me, 'brilliant') ? `Есть блестящий ход!` : ''} ${myBl ? `Зевков: ${myBl}. Нажимай на ходы со значками, чтобы увидеть, как было лучше.` : 'Без зевков — отличная работа!'}`);
    const firstBad = results.findIndex((r, i) => (i % 2 === 0) === (me === 'w') && ['blunder', 'mistake', 'miss'].includes(r.cls));
    if (firstBad >= 0) { await sleep(2200); if (alive) show(firstBad + 1); } else show(cur);
  })();
  return { close };
}
