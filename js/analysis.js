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

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const cpOf = (e) => e.mate !== undefined ? (e.mate > 0 ? 10000 - e.mate * 10 : e.mate < 0 ? -10000 - e.mate * 10 : 0) : e.cp;
// шанс на победу белых 0..100 (формула Lichess)
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
const fmt = (e) => Math.abs(e.cp || 0) >= 10000 ? '#' : e.mate !== undefined ? (e.mate === 0 ? '#' : `M${Math.abs(e.mate)}`) : (e.cp > 0 ? '+' : '') + (e.cp / 100).toFixed(1);
const CLS = {
  best: { t: 'Лучший ход', c: '#58cc02', s: '★' }, good: { t: 'Хороший ход', c: '#84d8ff', s: '✓' }, book: { t: 'Дебют', c: '#a58a6a', s: '📖' },
  inacc: { t: 'Неточность', c: '#ffc800', s: '?!' }, mistake: { t: 'Ошибка', c: '#ff9600', s: '?' }, blunder: { t: 'Зевок', c: '#ff4b4b', s: '??' }, forced: { t: 'Единственный ход', c: '#afafaf', s: '□' },
};

export function openAnalysis({ moves, me = 'w', title = 'Анализ партии', white = 'Белые', black = 'Чёрные', startFen = START }) {
  const root = el(`<div class="lesson an">
    <div class="lesson-top"><button class="icon-btn" data-x>${icon('close')}</button><div class="lesson-title">${title}</div><div style="width:44px"></div></div>
    <div class="lesson-body"><div class="an-wrap">
      <div class="an-board"><div class="evalbar"><i></i><span></span></div><div data-b></div></div>
      <div class="an-side">
        <div class="speech" data-say>${mascotSVG('think', { size: 64 })}<div class="bubble">Хоп изучает партию… <b data-p>0%</b><div class="bar green" style="margin-top:8px"><i data-pb style="width:0%"></i></div></div></div>
        <div data-sum></div>
        <svg class="an-graph" data-g viewBox="0 0 300 80" preserveAspectRatio="none"></svg>
        <div class="an-nav"><button class="btn gray sm" data-n="first">⏮</button><button class="btn gray sm" data-n="prev">◀</button><button class="btn gray sm" data-n="next">▶</button><button class="btn gray sm" data-n="last">⏭</button><button class="btn gray sm" data-n="flip">${icon('flip')}</button></div>
        <div class="an-moves" data-ml></div>
      </div></div></div></div>`);
  document.body.appendChild(root);
  let alive = true; const close = () => { stopSpeak(); alive = false; root.remove(); document.removeEventListener('keydown', keys); };
  $('[data-x]', root).onclick = close;
  const b = new Board($('[data-b]', root), { orientation: me }); b.enabled = false;
  // позиции
  const ch = game(startFen); const fens = [startFen], sans = [], played = [];
  for (const u of moves) { const m = uciMove(ch, u); if (!m) break; fens.push(ch.fen()); sans.push(m.san); played.push(m); }
  const N = played.length; const evals = new Array(N + 1).fill(null); let cur = N, results = null;
  b.set(fens[cur], false);
  const say = (mood, html) => { speak(html); $('[data-say]', root).innerHTML = `${mascotSVG(mood, { size: 64 })}<div class="bubble">${html}</div>`; };
  function setBar(e) {
    if (!e) return; const cp = cpOf(e); const p = winPct(cp);
    const bar = $('.evalbar', root); bar.classList.toggle('flip', b.orientation === 'b');
    $('.evalbar i', root).style.height = p + '%'; $('.evalbar span', root).textContent = fmt(e);
  }
  function show(k) {
    cur = Math.max(0, Math.min(N, k)); b.set(fens[cur]);
    const m = played[cur - 1]; b.setMarks({ last: m ? [m.from, m.to] : [], check: null }); b.arrows([]);
    root.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('cur', +x.dataset.i === cur - 1));
    const act = root.querySelector('[data-i].cur'); act && act.scrollIntoView({ block: 'nearest' });
    if (evals[cur]) setBar(evals[cur]);
    if (results && cur > 0) commentMove(cur - 1);
    else if (results && cur === 0) say('happy', 'Начальная позиция. Жми ▶ или стрелки на клавиатуре.');
    drawGraph();
  }
  function commentMove(i) {
    const r = results[i]; const m = played[i]; const no = Math.floor(i / 2) + 1 + (i % 2 ? '…' : '.');
    const arr = [];
    if (r.best && r.best !== m.from + m.to + (m.promotion || '')) arr.push({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), c: 'g' });
    if (['inacc', 'mistake', 'blunder'].includes(r.cls)) arr.push({ from: m.from, to: m.to, c: r.cls === 'blunder' ? 'r' : 'y' });
    b.arrows(arr);
    const c = CLS[r.cls]; const mine = (i % 2 === 0 ? 'w' : 'b') === me;
    let txt = `<b>${no} ${m.san}</b> — <span style="color:${c.c}">${c.t}</span>. Оценка: <b>${fmt(evals[i + 1])}</b>.`;
    if (r.bestSan && ['inacc', 'mistake', 'blunder'].includes(r.cls)) txt += ` Лучше было <b>${r.bestSan}</b> (${fmt(evals[i])}).`;
    if (r.cls === 'blunder' && r.missedMate) txt += ' Здесь был мат!';
    txt += ' ' + pickLine(r.cls === 'blunder' ? (mine ? 'anBlunderMe' : 'anBlunderThem') : r.cls === 'mistake' ? 'anMistake' : r.cls === 'best' ? 'anBest' : 'anOk');
    say(r.cls === 'blunder' ? (mine ? 'sad' : 'wow') : r.cls === 'best' ? 'cheer' : 'happy', txt);
  }
  function drawGraph() {
    const g = $('[data-g]', root); const pts = evals.map((e, i) => e ? [i / Math.max(1, N) * 300, 80 - winPct(cpOf(e)) / 100 * 80] : null).filter(Boolean);
    if (pts.length < 2) { g.innerHTML = ''; return; }
    const area = `M0,80 ` + pts.map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0]},80 Z`;
    const marks = results ? results.map((r, i) => ['mistake', 'blunder'].includes(r.cls) && evals[i + 1] ? `<circle cx="${(i + 1) / N * 300}" cy="${80 - winPct(cpOf(evals[i + 1])) / 100 * 80}" r="3" fill="${CLS[r.cls].c}"/>` : '').join('') : '';
    g.innerHTML = `<rect width="300" height="80" fill="#3c3c3c"/><path d="${area}" fill="#f1f1f1"/><line x1="0" y1="40" x2="300" y2="40" stroke="#999" stroke-dasharray="3 3"/><line x1="${cur / Math.max(1, N) * 300}" y1="0" x2="${cur / Math.max(1, N) * 300}" y2="80" stroke="#1cb0f6" stroke-width="2"/>${marks}`;
  }
  $('[data-g]', root).onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * N)); };
  root.querySelectorAll('[data-n]').forEach(x => x.onclick = () => { const n = x.dataset.n; sfx.tap(); if (n === 'flip') { b.flip(); setBar(evals[cur]); return; } show(n === 'first' ? 0 : n === 'last' ? N : n === 'prev' ? cur - 1 : cur + 1); });
  const keys = (e) => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', keys);
  function movesList() {
    let h = ''; for (let i = 0; i < N; i++) { const r = results && results[i]; const c = r ? CLS[r.cls] : null; if (i % 2 === 0) h += `<span class="mno">${i / 2 + 1}.</span>`; h += `<button class="mv" data-i="${i}">${sans[i]}${c && !['good', 'book', 'best'].includes(r.cls) ? `<i style="color:${c.c}">${c.s}</i>` : c && r.cls === 'best' ? `<i style="color:${c.c}">★</i>` : ''}</button>`; }
    $('[data-ml]', root).innerHTML = h; root.querySelectorAll('[data-i]').forEach(x => x.onclick = () => show(+x.dataset.i + 1));
  }
  movesList();
  // анализ
  (async () => {
    try { await newGame(); } catch { say('sad', 'Движок не запустился. Анализ недоступен в этом браузере.'); return; }
    const depth = N > 60 ? 11 : 13;
    for (let i = 0; i <= N && alive; i++) {
      const g2 = game(fens[i]);
      if (g2.isCheckmate()) evals[i] = { mate: 0, cp: g2.turn() === 'w' ? -10000 : 10000 };
      else if (g2.isStalemate() || g2.isInsufficientMaterial()) evals[i] = { cp: 0, move: null };
      else { const e = await analyse(fens[i], { depth }); evals[i] = e; }
      if (g2.isCheckmate()) evals[i] = { cp: g2.turn() === 'w' ? -10000 : 10000 };
      const p = Math.round((i + 1) / (N + 1) * 100);
      const pe = $('[data-p]', root); if (pe) { pe.textContent = p + '%'; $('[data-pb]', root).style.width = p + '%'; }
      if (i === cur) setBar(evals[i]); drawGraph();
    }
    if (!alive) return;
    // классификация
    results = played.map((m, i) => {
      const mover = i % 2 === 0 ? 1 : -1; const before = cpOf(evals[i]) * mover, afterE = cpOf(evals[i + 1]) * mover;
      const loss = Math.max(0, winPct(before) - winPct(afterE));
      const best = evals[i].move; const uci = m.from + m.to + (m.promotion || '');
      const legal = game(fens[i]).moves().length;
      let cls = loss >= 30 ? 'blunder' : loss >= 20 ? 'mistake' : loss >= 10 ? 'inacc' : 'good';
      if (cls === 'good' && best && uci === best) cls = 'best';
      if (legal === 1) cls = 'forced';
      if (i < 8 && loss < 6) cls = cls === 'best' ? 'best' : 'book';
      let bestSan = null; if (best && best !== '(none)') { const t = game(fens[i]); const mm = uciMove(t, best); bestSan = mm && mm.san; }
      const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
      return { cls, loss, best, bestSan, acc, missedMate: evals[i].mate !== undefined && evals[i].mate * mover > 0 && !(evals[i + 1].mate !== undefined && evals[i + 1].mate * mover >= 0) };
    });
    const side = (s) => results.filter((_, i) => (i % 2 === 0) === (s === 'w'));
    const accOf = (s) => { const r = side(s); return r.length ? Math.round(r.reduce((a, x) => a + x.acc, 0) / r.length) : 100; };
    const count = (s, c) => side(s).filter(x => x.cls === c).length;
    // Оценка силы игры в этой партии (как «рейтинг партии» на Chess.com): по точности, зевкам и длине
    const perf = (s) => {
      const a = accOf(s), r = side(s); if (r.length < 6) return null;
      const T = [[0, 100], [30, 250], [50, 500], [60, 800], [70, 1100], [80, 1500], [85, 1750], [90, 2050], [94, 2400], [97, 2750], [100, 3000]];
      let e = 100; for (let k = 1; k < T.length; k++) if (a <= T[k][0]) { const [x0, y0] = T[k - 1], [x1, y1] = T[k]; e = y0 + (y1 - y0) * (a - x0) / (x1 - x0); break; }
      e -= Math.min(300, count(s, 'blunder') * 70 + count(s, 'mistake') * 25);
      if (r.length < 15) e = e * .85 + 150;
      return Math.max(100, Math.round(e / 25) * 25);
    };
    const badge = (s) => { const e = perf(s); if (!e) return '<div class="an-elo none" title="Слишком короткая партия">—</div>';
      const c = e >= 2000 ? '#ce82ff' : e >= 1600 ? '#1cb0f6' : e >= 1200 ? '#58cc02' : e >= 800 ? '#ffc800' : '#ff9600';
      return `<div class="an-elo" style="--c:${c}"><span>${e}</span><small>рейтинг партии</small></div>`; };
    const row = (s, name) => `<div class="an-acc">${badge(s)}<b>${name}</b><span class="big">${accOf(s)}%</span><span class="muted">точность</span>
      <span style="color:${CLS.inacc.c}">?! ${count(s, 'inacc')}</span><span style="color:${CLS.mistake.c}">? ${count(s, 'mistake')}</span><span style="color:${CLS.blunder.c}">?? ${count(s, 'blunder')}</span></div>`;
    $('[data-sum]', root).innerHTML = `<div class="an-sum">${row('w', white)}${row('b', black)}</div>`;
    movesList();
    const myAcc = accOf(me), myBl = count(me, 'blunder');
    const myPerf = perf(me);
    say(myAcc >= 85 ? 'cheer' : myBl ? 'think' : 'happy', `Готово! Твоя точность — <b>${myAcc}%</b>${myPerf ? `, в этой партии ты играл примерно на <b>${myPerf}</b>` : ''}. ${myBl ? `Зевков: ${myBl}. Найди их на графике (красные точки) и посмотри, как было лучше.` : 'Без зевков — отлично!'} ${pickLine('anEnd')}`);
    const firstBad = results.findIndex((r, i) => (i % 2 === 0) === (me === 'w') && (r.cls === 'blunder' || r.cls === 'mistake'));
    if (firstBad >= 0) { await sleep(1800); if (alive) show(firstBad + 1); } else show(cur);
  })();
  return { close };
}
