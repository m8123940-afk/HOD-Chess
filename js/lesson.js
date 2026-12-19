// Проигрыватель уроков и тренировок
import { Board, PIECE_URL } from './board.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, confetti, sleep, haptic, confirmBox } from './ui.js';
import { game, uciMove, legalDests, answerAsk, checkGoal, findSolution, pieceDests, starsPar } from './rules.js';
import { PUZZLE_BY_ID } from './puzzles.js';
import { pickPuzzle, randomVariant, markSeen } from './variants.js';
import { noteSession } from './achievements.js';
import { explainWrong } from './explain.js';
import { bestMove, analyse } from './engine.js';
import * as store from './store.js';
import { pickLine } from './hop.js';
import { speak, stopSpeak } from './voice.js';

const PRAISE = ['Отлично!', 'Великолепно!', 'Так держать!', 'Точно!', 'Супер!', 'Блестяще!', 'В яблочко!'];
const THEME_TEXT = { 'm-fork': 'Найди вилку', 'm-pin': 'Свяжи фигуру и выиграй материал', 'm-skewer': 'Найди сквозной удар (рентген)', 'm-discovered': 'Найди вскрытое нападение', 'm-doublecheck': 'Найди двойной шах', 'm-defender': 'Убери защитника', 'm-backrank': 'Мат на последней горизонтали', 'm-smothered': 'Спёртый мат', 'm-sacrifice': 'Найди блестящую жертву!', 'm-mate3': 'Поставь мат в 3 хода', ladder: 'Мат двумя ладьями («лесенка») в один ход', qmate: 'Поставь мат ферзём в один ход', disc: 'Вскрытый шах: выиграй ферзя', mine: 'Найди ход лучше, чем в партии', mate1: 'Поставь мат в один ход', mate2: 'Поставь мат в два хода', hanging: 'Забери незащищённую фигуру', capture: 'Выиграй материал', fork: 'Найди двойной удар', check: 'Найди сильный шах', tactic: 'Найди лучший ход', promotion: 'Найди лучший ход' };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export function openLesson({ title, steps, mode = 'lesson', lessonId = null, onDone, learnFor = null }) {
  const s = store.state();
  const queue = steps.map((st, i) => ({ st, i, retry: false }));
  const tasks = queue.filter(q => q.st.t !== 'say').length;
  const cnt = { left: tasks, err: 0, uns: 0, ok: 0 };
  const t0 = Date.now(); let pos = 0, doneCount = 0, closed = false, combo = 0;
  const total = queue.length;
  const root = el(`<div class="lesson">
    <div class="lesson-top">
      <button class="icon-btn" data-x aria-label="Закрыть">${icon('close')}</button>
      ${mode === 'review' ? `<div class="lesson-title">${title}</div>` : '<div class="bar"><i style="width:0%"></i></div>'}
      <div style="width:44px"></div>
    </div>
    <div class="lesson-body"><div class="lesson-inner"></div></div>
    <div class="lesson-foot"><div class="foot-inner"></div></div>
    <div class="feedback"><div class="fi"><div class="ft"><div class="badge"></div><div><h3></h3><p></p></div></div><button class="btn">Продолжить</button></div></div>
  </div>`);
  document.body.appendChild(root);
  const inner = $('.lesson-inner', root), foot = $('.foot-inner', root), fb = $('.feedback', root), bar = $('.bar>i', root);
  $('[data-x]', root).onclick = async () => { if (doneCount === 0 || await confirmBox('Выйти из урока? Прогресс этого урока не сохранится.', 'Выйти', 'Остаться')) close(); };
  const keyH = (e) => { if (e.key === 'Enter' && fb.classList.contains('show')) $('.btn', fb).click(); };
  document.addEventListener('keydown', keyH);
  function close() { stopSpeak(); closed = true; document.removeEventListener('keydown', keyH); root.remove(); }
  const updBar = () => { if (bar) bar.style.width = Math.round(doneCount / total * 100) + '%'; };

  function counters() {
    return `<div class="counters">
      <div class="counter"><span class="cap">К изучению</span><div class="chip">${icon('target', 16)}<span data-c="left">${cnt.left}</span></div></div>
      <div class="counter err ${cnt.err ? 'on' : ''}"><span class="cap">Ошибка</span><div class="chip">✕ <span data-c="err">${cnt.err}</span></div></div>
      <div class="counter uns ${cnt.uns ? 'on' : ''}"><span class="cap">Неуверен</span><div class="chip">? <span data-c="uns">${cnt.uns}</span></div></div>
      <div class="counter ok ${cnt.ok ? 'on' : ''}"><span class="cap">Верно</span><div class="chip">✓ <span data-c="ok">${cnt.ok}</span></div></div></div>`;
  }
  function bump(k) { const e = $(`[data-c="${k}"]`, inner); if (!e) return; e.textContent = cnt[k]; const c = e.closest('.counter'); c.classList.add('on'); const ch = e.closest('.chip'); ch.classList.remove('bump'); void ch.offsetWidth; ch.classList.add('bump'); const l = $('[data-c="left"]', inner); if (l) l.textContent = cnt.left; }

  // фидбек снизу
  function feedback(kind, title, text, onNext, btnText = 'Продолжить', hopCheer = false) {
    fb.className = 'feedback ' + (kind === 'bad' ? 'bad' : 'ok');
    $('.badge', fb).innerHTML = kind === 'bad' ? mascotSVG('sad', { size: 56 }) : hopCheer && store.state().settings.hopTalk ? mascotSVG('cheer', { size: 56 }) : `<span style="color:var(--green)">${icon('check', 40)}</span>`;
    $('h3', fb).textContent = title; $('p', fb).innerHTML = text || '';
    const b = $('.btn', fb); b.textContent = btnText; b.className = 'btn ' + (kind === 'bad' ? 'red' : '');
    b.onclick = () => { fb.classList.remove('show'); onNext(); };
    fb.querySelector('.learn-btn')?.remove();
    requestAnimationFrame(() => fb.classList.add('show')); speak(title + '. ' + (text || ''));
    kind === 'bad' ? sfx.wrong() : sfx.correct(); haptic(kind === 'bad' ? 40 : 12);
  }
  // итог шага: 'ok' | 'uns' | 'err'
  function finishStep(item, res, why) {
    const st = item.st;
    if (st.t !== 'say') {
      if (res === 'ok') cnt.ok++; else if (res === 'uns') cnt.uns++; else cnt.err++;
      if (!item.retry) cnt.left--;
      bump(res === 'ok' ? 'ok' : res === 'uns' ? 'uns' : 'err');
      if (item.pz && item.t0 && mode !== 'placement') { // адаптивная сложность: быстро и верно — сложнее, ошибка — легче
        const sec = (Date.now() - item.t0) / 1000; const d = res === 'ok' ? (sec < 20 ? 35 : sec < 45 ? 15 : 0) : res === 'err' ? -45 : -10;
        s.adapt = Math.max(-300, Math.min(450, (s.adapt || 0) + d)); }
      const pid0 = st.pid || (item.pz && item.pz.id); const rid = pid0 ? 'p:' + pid0 : (lessonId ? `s:${lessonId}#${item.i}` : null);
      if (rid && (mode !== 'lesson' || res !== 'ok' || pid0)) store.reviewResult(rid, res === 'ok');
      if (st.pid || item.pz) { const p = item.pz || PUZZLE_BY_ID[st.pid]; if (p) store.puzzleElo(p.r, res === 'ok'); s.stats.puzzles++; if (res === 'ok') s.stats.correct++; }
      if (res === 'err' && !item.retry && mode !== 'review') queue.push({ st: item.pz && st.pool ? { t: 'line', pid: item.pz.id } : st, i: item.i, retry: true });
    }
    doneCount++; updBar();
    const go = () => next();
    if (st.t === 'say') return go();
    combo = res === 'ok' ? combo + 1 : 0;
    if (res === 'err') {
      feedback('bad', item.retry ? 'Пока не получилось' : 'Ошибка', why || (mode === 'review' ? 'Не страшно — эта тема просто ещё не закрепилась.' : pickLine('wrong') + ' Вернёмся к этому заданию в конце урока.'), go, 'Понятно');
      // «Укрепить»: если задание непонятно — сразу предлагаем урок по этой теме
      const L = learnFor && learnFor(st, item.pz || (st.pid && PUZZLE_BY_ID[st.pid]));
      if (L) { const lb = el(`<button class="btn ghost learn-btn">📘 Изучить «${L.title}»</button>`); lb.onclick = () => { fb.classList.remove('show'); close(); L.go(); }; $('.fi', fb).appendChild(lb); }
    }
    else feedback('ok', res === 'uns' ? 'Верно, но с подсказкой' : combo === 3 ? pickLine('combo3') : combo === 5 ? pickLine('combo5') : pickLine('correct'), why || '', go, 'Продолжить', combo >= 3);
  }
  function next() {
    if (closed) return;
    if (pos >= queue.length) return finish();
    const item = queue[pos++]; render(item);
  }
  function setFoot(html) { foot.innerHTML = html; }
  function mkBoard(opts = {}) {
    const wrap = el('<div class="board-wrap"><div></div></div>');
    const b = new Board(wrap.firstChild, opts);
    return { wrap, b };
  }
  // ---------- отрисовка шагов ----------
  function render(item) {
    const st = item.st; inner.innerHTML = ''; setFoot('');
    if (item.retry && st.t !== 'say') inner.appendChild(el(`<div class="cap" style="text-align:center;color:var(--orange)">Повторим ошибку</div>`));
    const R = { say, tap, choice, yesno, stars, move, line, opening, play }[st.t];
    R(item);
  }
  function prompt(text) { inner.appendChild(el(`<div class="prompt-strip">${text}</div>`)); speak(text.split('<span class="muted"')[0]); }
  function boardFrom(st, opts) {
    const { wrap, b } = mkBoard(opts);
    if (st.fen || st.pos) b.set(st.fen || st.pos, false);
    if (st.arrows) b.arrows(st.arrows.map(a => ({ from: a[0], to: a[1], c: a[2] || 'g' })));
    if (st.marks) b.setMarks(st.marks);
    return { wrap, b };
  }
  function orient(st) { if (st.orient) return st.orient; const f = st.fen; return f && f.split(' ')[1] === 'b' ? 'b' : 'w'; }
  function say(item) {
    const st = item.st;
    inner.appendChild(el(`<div class="speech">${mascotSVG(st.mood || 'happy', { size: 96 })}<div class="bubble">${st.text}</div></div>`)); speak(st.text);
    if (st.fen || st.pos) { const { wrap, b } = boardFrom(st, { orientation: st.orient || 'w' }); b.enabled = false; inner.appendChild(wrap); }
    setFoot(`<div class="grow"></div><button class="btn" data-n>Далее</button>`);
    $('[data-n]', foot).onclick = () => { sfx.tap(); finishStep(item, 'ok'); };
  }
  function tap(item) {
    const st = item.st; prompt(st.q);
    const { wrap, b } = boardFrom(st, { orientation: 'w' }); inner.appendChild(wrap); inner.appendChild(el(counters()));
    let hint = false;
    b.onSquare = (sq) => {
      if (st.a.includes(sq)) { b.flash(sq, true); b.enabled = false; finishStep(item, hint ? 'uns' : 'ok', st.why); }
      else { b.flash(sq, false); sfx.wrong(); b.enabled = false; b.setMarks({ target: st.a }); finishStep(item, 'err', st.a.length > 4 ? `Правильные клетки подсвечены на доске. ${st.why || ''}` : `Правильно: <b>${st.a.join(' или ')}</b>. ${st.why || ''}`); }
      return true;
    };
    hintBtn(() => { hint = true; b.setMarks({ hint: [st.a[0][0] + '1', st.a[0][0] + '8'] }); });
  }
  function hintBtn(fn, extra = '') {
    if (mode === 'legend') { setFoot(`<div class="grow"></div>${extra}`); return; }
    setFoot(`<button class="hint-btn" data-h title="Подсказка">${icon('bulb')}</button><div class="grow"></div>${extra}`);
    $('[data-h]', foot).onclick = () => { sfx.tap(); fn(); $('[data-h]', foot).style.visibility = 'hidden'; };
  }
  function choice(item) {
    const st = item.st; prompt(st.q);
    if (st.img) inner.appendChild(el(`<div style="display:grid;place-items:center"><img src="${PIECE_URL(st.img)}" style="width:120px;height:120px;animation:pop .3s"></div>`));
    if (st.fen || st.pos) { const { wrap, b } = boardFrom(st, { orientation: 'w' }); b.enabled = false; inner.appendChild(wrap); }
    const two = st.imgs && st.opts.length === 2;
    const box = el(`<div class="choices ${two ? 'two' : ''}">${st.opts.map((o, i) => `<button class="choice ${two ? 'center' : ''}" data-i="${i}">${st.imgs ? `<img src="${PIECE_URL(st.imgs[i])}">` : `<span class="num">${i + 1}</span>`}<span>${o}</span></button>`).join('')}</div>`);
    inner.appendChild(box); inner.appendChild(el(counters()));
    let sel = -1;
    setFoot(`<div class="grow"></div><button class="btn" data-c disabled>Проверить</button>`);
    const cb = $('[data-c]', foot);
    box.querySelectorAll('.choice').forEach(b => b.onclick = () => { sfx.tap(); box.querySelectorAll('.choice').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = +b.dataset.i; cb.disabled = false; });
    const keys = (e) => { const n = +e.key; if (n >= 1 && n <= st.opts.length) box.children[n - 1].click(); if (e.key === 'Enter' && !cb.disabled) cb.click(); };
    document.addEventListener('keydown', keys);
    cb.onclick = () => {
      document.removeEventListener('keydown', keys); cb.disabled = true;
      const ok = sel === st.a; box.children[sel].classList.add(ok ? 'right' : 'wrong'); if (!ok) box.children[st.a].classList.add('right');
      box.querySelectorAll('.choice').forEach(b => b.onclick = null);
      finishStep(item, ok ? 'ok' : 'err', ok ? st.why : `Правильный ответ: <b>${st.opts[st.a]}</b>. ${st.why || ''}`);
    };
  }
  function yesno(item) {
    const st = item.st; prompt(st.q);
    if (st.fen || st.pos) { const { wrap, b } = boardFrom(st, { orientation: 'w' }); b.enabled = false; inner.appendChild(wrap); }
    else inner.appendChild(el(`<div style="display:grid;place-items:center;padding:10px">${mascotSVG('think', { size: 140 })}</div>`));
    inner.appendChild(el(counters()));
    const ans = st.ask ? answerAsk(st.fen, st.ask) : st.a;
    setFoot(`<div class="grow"></div><button class="btn gray" data-v="0" style="min-width:110px">Нет</button><button class="btn gray" data-v="1" style="min-width:110px">Да</button>`);
    const keys = (e) => { if (/^[yдн]$/i.test(e.key) || e.key === 'n') { const v = /[yд]/i.test(e.key); foot.querySelector(`[data-v="${v ? 1 : 0}"]`).click(); } };
    document.addEventListener('keydown', keys);
    foot.querySelectorAll('[data-v]').forEach(btn => btn.onclick = () => {
      document.removeEventListener('keydown', keys);
      const v = btn.dataset.v === '1'; const ok = v === ans;
      btn.classList.remove('gray'); btn.classList.add(ok ? 'blue' : 'red');
      foot.querySelectorAll('[data-v]').forEach(x => x.onclick = null);
      finishStep(item, ok ? 'ok' : 'err', ok ? (st.why || '') : `Правильный ответ: <b>${ans ? 'Да' : 'Нет'}</b>. ${st.why || ''}`);
    });
  }
  function stars(item) {
    const st = item.st; const map = { ...st.pos };
    const from = Object.keys(map).find(k => map[k][0] === 'w');
    const goals = st.eat ? Object.keys(map).filter(k => map[k][0] === 'b') : [...st.stars];
    const par = starsPar(map, from, goals); let moves = 0, cur = from, hint = false, left = [...goals];
    prompt(`${st.q} <span class="muted" style="margin-left:8px" data-m>· ходов: 0 / лучший результат ${par}</span>`);
    const { wrap, b } = mkBoard({ orientation: 'w' }); b.set(map, false); if (!st.eat) b.setMarks({ stars: left });
    inner.appendChild(wrap); inner.appendChild(el(counters()));
    b.setDests((sq) => sq === cur ? pieceDests(b.map, sq) : []);
    b.onBadPick = () => sfx.wrong();
    b.onMove = (f, t) => {
      const nm = { ...b.map }; let p = nm[f]; delete nm[f]; const cap = !!nm[t];
      if (p[1] === 'P' && t[1] === '8') { p = 'wQ'; sfx.unlock(); }
      nm[t] = p; b.set(nm); cur = t; moves++; cap ? sfx.capture() : sfx.move();
      if (left.includes(t)) { left = left.filter(x => x !== t); if (!st.eat) b.collectStar(t); setTimeout(() => sfx.star(), 120); }
      $('[data-m]', inner).textContent = `· ходов: ${moves} / лучший результат ${par}`;
      if (!left.length) { b.enabled = false; setTimeout(() => finishStep(item, hint || moves > par ? 'uns' : 'ok', moves > par ? `Можно было за ${par} ${par < 5 ? 'хода' : 'ходов'}. Попробуй найти короткий путь в следующий раз!` : ''), 350); }
      else if (moves > par + 6) { b.enabled = false; finishStep(item, 'err', `Слишком много ходов. Лучший путь — ${par}.`); }
    };
    hintBtn(() => { hint = true; b.select(cur); }, `<button class="btn gray sm" data-r>Сначала</button>`);
    $('[data-r]', foot).onclick = () => { moves = 0; cur = from; left = [...goals]; b.set(map, false); b.clearMarks(); if (!st.eat) b.setMarks({ stars: left }); $('[data-m]', inner).textContent = `· ходов: 0 / лучший результат ${par}`; };
  }
  // Игровая доска с chess.js
  function playable(fen, o) {
    const ch = game(fen); const { wrap, b } = mkBoard({ orientation: o }); b.set(fen, false);
    const marksFor = (m) => ({ last: m ? [m.from, m.to] : [], check: ch.inCheck() ? kingSq(ch, ch.turn()) : null });
    b.setDests((sq) => { const p = ch.get(sq); return p && p.color === ch.turn() ? legalDests(ch, sq) : []; });
    const apply = (uci, anim = true) => { const m = uciMove(ch, uci); if (!m) return null; b.set(ch.fen(), anim); b.setMarks(marksFor(m)); ch.inCheck() ? sfx.check() : m.captured ? sfx.capture() : sfx.move(); return m; };
    return { ch, b, wrap, apply };
  }
  const kingSq = (ch, c) => { for (const r of ch.board()) for (const p of r) if (p && p.type === 'k' && p.color === c) return p.square; return null; };
  function move(item) {
    const st = item.st; const side = st.fen.split(' ')[1];
    prompt(`${st.q}${st.q.includes('чёрных') || st.q.includes('белых') ? '' : side === 'b' ? ' <span class="muted">(ход чёрных)</span>' : ''}`);
    const g = playable(st.fen, orient(st)); inner.appendChild(g.wrap); inner.appendChild(el(counters()));
    if (st.arrows) g.b.arrows(st.arrows.map(a => ({ from: a[0], to: a[1], c: a[2] || 'g' })));
    let hint = false, err = false;
    const sol = st.accept && st.accept.length ? st.accept[0] : findSolution(st.fen, st);
    g.b.onMove = async (f, t, pr) => {
      const uci = f + t + (pr || ''); const ok = checkGoal(st.fen, uci, st);
      g.b.arrows([]);
      g.apply(uci);
      if (ok) { g.b.flash(t, true); g.b.enabled = false; finishStep(item, err ? 'err' : hint ? 'uns' : 'ok', err ? 'Со второй попытки — тоже засчитывается как ошибка, но ты разобрался!' : ''); }
      else {
        g.b.flash(t, false); sfx.wrong(); haptic(40); err = true; g.b.enabled = false;
        g.ch.load(st.fen, { skipValidation: true }); g.b.set(st.fen); g.apply(uci); await sleep(450); await refute(g, st.fen, uci, st.goal === 'mate');
        await sleep(100); g.ch.load(st.fen, { skipValidation: true }); g.b.set(st.fen); g.b.clearMarks(); g.b.enabled = true;
        if (sol) { g.b.arrows([{ from: sol.slice(0, 2), to: sol.slice(2, 4), c: 'y' }]); }
      }
    };
    hintBtn(() => { hint = true; if (sol) g.b.setMarks({ hint: [sol.slice(0, 2)] }); });
  }
  // Разбор ошибки: показываем ответ соперника красной стрелкой и объяснение Хопа
  async function refute(g, fenBefore, uci, mate) {
    let ex = null; try { ex = explainWrong(fenBefore, uci, { mate }); } catch {}
    if (!ex || !ex.text) return;
    if (ex.reply) { try { g.apply(ex.reply); g.b.arrows([{ from: ex.reply.slice(0, 2), to: ex.reply.slice(2, 4), c: 'r' }]); } catch {} }
    const w = el(`<div class="why-box">${mascotSVG('teach', { size: 54 })}<div><b>Почему не так?</b><div>${ex.text}</div><button class="btn sm" data-ok>Понятно, ещё раз</button></div></div>`);
    inner.appendChild(w); w.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    try { speak(ex.text); } catch {}
    await new Promise(r => { $('[data-ok]', w).onclick = r; });
    w.remove(); g.b.arrows([]);
  }
  // Задача из банка: поддерживает мат в 1, мат в 2 и выигрыш материала
  function line(item) {
    if (!item.pz) {
      const base = item.st.pool ? pickPuzzle(item.st.pool) : (PUZZLE_BY_ID[item.st.pid] || (s.myPuzzles || []).find(x => x.id === item.st.pid));
      if (base && !item.st.pool) markSeen(base.id);
      item.pz = base && base.theme !== 'mine' ? randomVariant(base) : base;
    } else if (item.pz.theme !== 'mine') item.pz = randomVariant(PUZZLE_BY_ID[item.pz.id] || item.pz);
    const p = item.pz; if (!p) return finishStep(item, 'ok'); item.t0 = Date.now();
    const side = p.fen.split(' ')[1];
    prompt(`${item.st.q && !p.chk ? item.st.q : p.chk ? '<span style="color:var(--red)">Тебе шах!</span> ' + (p.theme.startsWith('mate') ? THEME_TEXT[p.theme] : 'Найди лучший ответ') : (p.sac && !THEME_TEXT[p.theme] ? THEME_TEXT['m-sacrifice'] : (THEME_TEXT[p.theme] || 'Найди лучший ход'))} <span class="muted">· ход ${side === 'w' ? 'белых' : 'чёрных'}</span>`);
    const g = playable(p.fen, side); inner.appendChild(g.wrap);
    if (p.theme === 'mine') inner.appendChild(el(`<div class="speech">${mascotSVG('think', { size: 52 })}<div class="bubble" style="font-size:14px">Партия против <b>${p.vs}</b> (${p.date}). Ты сыграл <b>${p.played}</b> — это стоило тебе позиции.</div></div>`));
    inner.appendChild(el(counters()));
    let ply = 0, hint = false, err = false; const mateN = ['mate1', 'ladder', 'qmate'].includes(p.theme) ? 1 : p.theme === 'mate2' ? 2 : 0;
    const okMove = (uci) => {
      const fen = g.ch.fen();
      if (mateN && ply === 2 * mateN - 2) return checkGoal(fen, uci, { goal: 'mate' });
      if (ply === 0) return p.accept.includes(uci.slice(0, 4)) || p.accept.includes(uci) || checkGoal(fen, uci, { goal: 'mate' });
      return uci.slice(0, 4) === (p.line[ply] || '').slice(0, 4);
    };
    const solAt = () => { if (mateN && ply === 2 * mateN - 2) return findSolution(g.ch.fen(), { goal: 'mate' }); return ply === 0 ? p.accept[0] : p.line[ply]; };
    g.b.onMove = async (f, t, pr) => {
      const uci = f + t + (pr || ''); let ok = okMove(uci); const fenBefore = g.ch.fen();
      if (!ok && p.theme === 'mine' && ply === 0) { try { const t2 = game(fenBefore); if (uciMove(t2, uci)) { const e = t2.isCheckmate() ? { cp: 10000 } : await analyse(t2.fen(), { depth: 10 }); const sg = side === 'w' ? 1 : -1; const cp = e.mate !== undefined ? (e.mate * sg > 0 ? 10000 : -10000) : e.cp * sg; if (p.bestCp - cp <= 60) { ok = true; hint = true; } } } catch {} }
      g.b.arrows([]); g.apply(uci);
      if (!ok) {
        g.b.flash(t, false); sfx.wrong(); err = true; g.b.enabled = false; await sleep(450);
        await refute(g, fenBefore, uci, !!mateN && ply === 2 * mateN - 2);
        g.ch.load(fenBefore, { skipValidation: true }); g.b.set(fenBefore); g.b.clearMarks(); g.b.enabled = true;
        const s2 = solAt(); if (s2) g.b.arrows([{ from: s2.slice(0, 2), to: s2.slice(2, 4), c: 'y' }]); return;
      }
      g.b.flash(t, true); ply++;
      const solved = g.ch.isCheckmate() || (!mateN && ply >= 1) || (mateN && ply >= 2 * mateN - 1);
      if (solved) {
        g.b.enabled = false;
        if (!mateN && p.line[1]) { await sleep(500); g.apply(p.line[1]); }
        return finishStep(item, err ? 'err' : hint ? 'uns' : 'ok', err ? 'Решение показано стрелкой — задача вернётся в «Укрепить».' : '');
      }
      // ответ соперника
      g.b.enabled = false; await sleep(450);
      let reply = (uci.slice(0, 4) === p.line[0].slice(0, 4)) ? p.line[1] : null;
      if (!reply || !uciMove(game(g.ch.fen()), reply)) { try { reply = (await bestMove(g.ch.fen(), { depth: 8 })).move; } catch { reply = g.ch.moves({ verbose: true })[0]; reply = reply && reply.from + reply.to; } }
      if (reply) g.apply(reply); ply++; g.b.enabled = true;
    };
    hintBtn(() => { hint = true; const s2 = solAt(); if (s2) g.b.setMarks({ hint: [s2.slice(0, 2)] }); });
  }
  // Повтор дебютной линии / угадывание ходов партии мастеров
  function opening(item) {
    const st = item.st; const o = st.orient || 'w'; const side = st.side || null; const notes = st.notes || {};
    prompt(st.guess ? `Угадай ходы белых: «${st.name}»` : st.arrows === false ? `«${st.name}» по памяти${side ? (side === 'w' ? ' — за белых' : ' — за чёрных') : ''}` : `Повторяй ходы по стрелкам: «${st.name}»`);
    const g = playable('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', o); inner.appendChild(g.wrap);
    const note = el(`<div class="speech" style="min-height:64px">${mascotSVG('happy', { size: 56 })}<div class="bubble" style="font-size:15px">${side ? 'Твой ход!' : 'Начинаем!'}</div></div>`);
    inner.appendChild(note); inner.appendChild(el(counters()));
    const sayNote = (txt, mood = 'happy') => { note.innerHTML = `${mascotSVG(mood, { size: 56 })}<div class="bubble" style="font-size:15px">${txt}</div>`; };
    let i = 0, errs = 0, hint = false;
    const mine = (k) => !side || (k % 2 === 0 ? 'w' : 'b') === side;
    const arrowFor = (k, c = 'g') => [{ from: st.moves[k].slice(0, 2), to: st.moves[k].slice(2, 4), c }];
    const show = () => g.b.arrows(st.arrows === false ? [] : arrowFor(i));
    const after = async () => {
      if (notes[i]) sayNote(notes[i], 'wow');
      i++;
      if (i >= st.moves.length) { g.b.enabled = false; const res = errs === 0 ? (hint ? 'uns' : 'ok') : errs <= 2 && st.guess ? 'uns' : 'err'; return finishStep(item, res, st.guess ? `Угадано ${Math.max(0, Math.ceil(st.moves.length / 2) - errs)} из ${Math.ceil(st.moves.length / 2)} ходов.` : 'Линия выучена!'); }
      if (!mine(i)) { g.b.enabled = false; await sleep(450); g.apply(st.moves[i]); g.b.enabled = true; return after(); }
      show();
    };
    g.b.onMove = async (f, t, pr) => {
      const uci = f + t; const fenBefore = g.ch.fen(); const want = st.moves[i];
      g.apply(uci + (pr || ''));
      if (uci !== want.slice(0, 4)) {
        g.b.flash(t, false); sfx.wrong(); errs++; g.b.enabled = false; await sleep(600);
        g.ch.load(fenBefore); g.b.set(fenBefore);
        if (st.guess) { sayNote('Не угадал. Смотри, как сыграл мастер.', 'think'); g.b.arrows(arrowFor(i, 'y')); await sleep(700); g.apply(want); g.b.arrows([]); g.b.enabled = true; return after(); }
        g.b.enabled = true; g.b.arrows(arrowFor(i, 'y')); return;
      }
      g.b.flash(t, true); g.b.arrows([]); after();
    };
    if (!mine(0)) { g.b.enabled = false; setTimeout(async () => { g.apply(st.moves[0]); g.b.enabled = true; await after(); }, 600); } else show();
    hintBtn(() => { hint = true; g.b.arrows(arrowFor(i, 'b')); });
  }
  // Доигрывание против движка
  function play(item) {
    const st = item.st; const side = st.fen.split(' ')[1];
    prompt(`${st.q} <span class="muted" data-m>· ходов: 0 / ${st.max}</span>`);
    const g = playable(st.fen, side); inner.appendChild(g.wrap); inner.appendChild(el(counters()));
    let n = 0, tries = 0;
    const restart = () => { n = 0; g.ch.load(st.fen); g.b.set(st.fen); g.b.clearMarks(); g.b.enabled = true; $('[data-m]', inner).textContent = `· ходов: 0 / ${st.max}`; };
    g.b.onMove = async (f, t, pr) => {
      const m = g.apply(f + t + (pr || 'q')); if (!m) return; n++; $('[data-m]', inner).textContent = `· ходов: ${n} / ${st.max}`;
      if (st.goal === 'mate' && g.ch.isCheckmate()) { g.b.enabled = false; return finishStep(item, tries ? 'uns' : 'ok', `Мат за ${n} ${n < 5 ? 'хода' : 'ходов'}!`); }
      if (st.goal === 'promote' && m.promotion) { g.b.enabled = false; return finishStep(item, tries ? 'uns' : 'ok', 'Пешка прошла в ферзи!'); }
      const draw = g.ch.isStalemate() || g.ch.isInsufficientMaterial() || g.ch.isThreefoldRepetition();
      if (st.goal === 'hold' && (draw || n >= st.max)) { g.b.enabled = false; return finishStep(item, tries ? 'uns' : 'ok', draw ? 'Ничья — ты удержал позицию!' : 'Ты продержался — пешка не прошла!'); }
      if (draw || n >= st.max) { tries++; g.b.enabled = false; sfx.wrong(); await sleep(400);
        const why = g.ch.isStalemate() ? 'Это пат — ничья. Оставляй королю свободное поле!' : draw ? 'Материала для победы не осталось.' : 'Ходы закончились.';
        if (tries >= 3) return finishStep(item, 'err', why);
        feedbackRetry(why, restart); return; }
      g.b.enabled = false; await sleep(250);
      try { const r = await bestMove(g.ch.fen(), { movetime: 250 }); if (r.move && r.move !== '(none)') g.apply(r.move); }
      catch { const ms = g.ch.moves({ verbose: true }); const mv = ms[Math.floor(Math.random() * ms.length)]; if (mv) g.apply(mv.from + mv.to); }
      if (st.goal === 'hold') { const last = g.ch.history({ verbose: true }).slice(-1)[0]; if (g.ch.isCheckmate() || (last && last.promotion)) { tries++; sfx.wrong(); await sleep(500); const why = 'Пешка соперника прошла в ферзи. Вспомни правило квадрата!'; if (tries >= 3) return finishStep(item, 'err', why); feedbackRetry(why, restart); return; } }
      g.b.enabled = true;
    };
    setFoot(`<div class="grow"></div><button class="btn gray sm" data-r>Сначала</button>`);
    $('[data-r]', foot).onclick = restart;
  }
  function feedbackRetry(why, restart) {
    feedback('bad', 'Попробуй ещё раз', why, () => restart(), 'Заново');
  }
  // ---------- итог ----------
  function finish() {
    const secs = Math.round((Date.now() - t0) / 1000);
    const acc = tasks ? Math.round(cnt.ok / Math.max(1, cnt.ok + cnt.err + cnt.uns) * 100) : 100;
    const perfect = cnt.err === 0 && cnt.uns === 0;
    const xp = (mode === 'placement' ? 0 : 10 + (perfect ? 5 : 0) + Math.min(10, Math.floor(cnt.ok / 2))) * (store.boostOn() ? 2 : 1);
    const gems = mode === 'placement' ? 0 : 3 + (perfect ? 5 : 0);
    if (mode !== 'placement') { store.addXP(store.boostOn() ? xp / 2 : xp); s.stats.lessons++; noteSession(); if (perfect) s.stats.perfect++; s.gems += gems; }
    if (lessonId) { const d = s.done[lessonId] || { best: 0, times: 0 }; d.best = Math.max(d.best, acc / 100); d.times++; s.done[lessonId] = d; }
    store.save();
    const passed = mode !== 'placement' || acc >= 75;
    inner.innerHTML = ''; setFoot(''); $('.lesson-top', root).style.visibility = 'hidden';
    const body = $('.lesson-body', root);
    body.innerHTML = `<div class="result">
      ${mascotSVG(passed ? 'cheer' : 'sad', { size: 180 })}
      <h1>${mode === 'placement' ? (passed ? 'Тест пройден!' : 'Пока рановато') : perfect ? 'Идеальный урок!' : 'Урок пройден!'}</h1>
      ${mode === 'placement' ? `<p class="muted" style="max-width:360px">${passed ? 'Разделы открыты — можно идти дальше.' : 'Нужно 75% правильных ответов. Пройди уроки по порядку — это быстро!'}</p>` : ''}
      <div class="res-cards">
        ${mode !== 'placement' ? `<div class="res-card" style="--c:var(--yellow)"><div class="h">Всего опыта</div><div class="v">${icon('bolt', 22)} ${xp}</div></div>` : ''}
        <div class="res-card" style="--c:var(--green);animation-delay:.1s"><div class="h">${acc >= 90 ? 'Отлично' : 'Точность'}</div><div class="v">🎯 ${acc}%</div></div>
        ${gems ? `<div class="res-card" style="--c:#1cb0f6;animation-delay:.15s"><div class="h">Кристаллы</div><div class="v">💎 +${gems}</div></div>` : ''}<div class="res-card" style="--c:var(--blue);animation-delay:.2s"><div class="h">Время</div><div class="v">⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</div></div>
      </div></div>`;
    setFoot(`<div class="grow"></div><button class="btn wide" style="max-width:320px" data-f>Продолжить</button>`);
    passed ? (sfx.complete(), confetti()) : sfx.fail();
    $('[data-f]', foot).onclick = () => { close(); onDone && onDone({ acc, passed, xp, perfect }); };
  }
  updBar(); next();
  return { close };
}
