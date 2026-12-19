// Связка с Chess.com / Lichess: загрузка партий, рейтинга, поиск своих ошибок и личные задачи
import { Chess } from './vendor/chess.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, toast, confirmBox } from './ui.js';
import { game, uciMove } from './rules.js';
import { analyse, newGame } from './engine.js';
import { openAnalysis } from './analysis.js';
import { openLesson } from './lesson.js';
import * as store from './store.js';

const S = () => store.state();
const cpOf = (e) => e.mate !== undefined ? (e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10) : e.cp;
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);

async function getJSON(url, headers) { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(r.status === 404 ? 'Игрок не найден' : 'Ошибка сети ' + r.status); return r.json(); }
// ---------- загрузка ----------
export async function fetchProfile(site, user) {
  if (site === 'chesscom') {
    const st = await getJSON(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/stats`);
    const r = (k) => st[k] && st[k].last ? st[k].last.rating : null;
    return { rapid: r('chess_rapid'), blitz: r('chess_blitz'), bullet: r('chess_bullet'), daily: r('chess_daily'), puzzles: st.tactics && st.tactics.highest ? st.tactics.highest.rating : null };
  }
  const u = await getJSON(`https://lichess.org/api/user/${encodeURIComponent(user)}`);
  const p = (k) => u.perfs && u.perfs[k] ? u.perfs[k].rating : null;
  return { rapid: p('rapid'), blitz: p('blitz'), bullet: p('bullet'), daily: p('correspondence'), puzzles: p('puzzle') };
}
export async function fetchGames(site, user, max = 40, months = 3) {
  const me = user.toLowerCase(); const out = [];
  if (site === 'chesscom') {
    const arch = await getJSON(`https://api.chess.com/pub/player/${encodeURIComponent(me)}/games/archives`);
    const urls = (arch.archives || []).slice(-months).reverse();
    for (const u of urls) { const d = await getJSON(u); for (const g of (d.games || []).reverse()) { if (g.rules !== 'chess' || !g.pgn) continue; const ch = new Chess(); try { ch.loadPgn(g.pgn); } catch { continue; } const color = g.white.username.toLowerCase() === me ? 'w' : 'b';
      if (g.initial_setup && !/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w KQkq - 0 1$/.test(g.initial_setup)) continue;
      const res = g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '½-½';
      out.push({ id: 'cc' + (g.uuid || g.end_time), site, moves: ch.history({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')), me: color, white: g.white.username, black: g.black.username, wr: g.white.rating, br: g.black.rating, result: res, speed: g.time_class, date: new Date(g.end_time * 1000).toISOString().slice(0, 10), opening: (g.eco || '').split('/').pop().replace(/-/g, ' ').slice(0, 60) });
      if (out.length >= max) return out; } }
    return out;
  }
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&moves=true&opening=true&pgnInJson=false`, { headers: { Accept: 'application/x-ndjson' } });
  if (!r.ok) throw new Error(r.status === 404 ? 'Игрок не найден' : 'Ошибка сети ' + r.status);
  const txt = await r.text();
  for (const line of txt.split('\n')) { if (!line.trim()) continue; const g = JSON.parse(line); if (g.variant !== 'standard' || !g.moves) continue;
    const ch = new Chess(); let ok = true; for (const t of g.moves.split(' ')) { try { ch.move(t); } catch { ok = false; break; } } if (!ok) continue;
    const nm = (pl) => pl.user ? pl.user.name : pl.aiLevel ? `Stockfish ур. ${pl.aiLevel}` : 'Аноним'; const wn = nm(g.players.white), bn = nm(g.players.black);
    out.push({ id: 'li' + g.id, site, moves: ch.history({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')), me: wn.toLowerCase() === me ? 'w' : 'b', white: wn, black: bn, wr: g.players.white.rating, br: g.players.black.rating, result: g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½', speed: g.speed === 'correspondence' ? 'daily' : g.speed, date: new Date(g.createdAt).toISOString().slice(0, 10), opening: g.opening ? g.opening.name : '' }); }
  return out;
}
// ---------- PGN: любая партия (боты chess.com, заочные, турниры, книги) ----------
export function parsePgn(text) {
  const head = {}; text.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { head[k] = v; });
  let body = text.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/\$\d+/g, ' ');
  for (let k = 0; k < 6 && /\([^()]*\)/.test(body); k++) body = body.replace(/\([^()]*\)/g, ' '); // варианты
  body = body.replace(/(1-0|0-1|1\/2-1\/2|\*)\.?\s*$/, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/[!?]+/g, '');
  const start = head.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const ch = new Chess(start); const moves = [];
  for (const t of body.trim().split(/\s+/)) { if (!t || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) continue; let m; try { m = ch.move(t, { strict: false }); } catch { m = null; } if (!m) break; moves.push(m.from + m.to + (m.promotion || '')); }
  if (!moves.length) throw new Error('В тексте не нашлось ходов');
  return { moves, startFen: start, white: head.White || 'Белые', black: head.Black || 'Чёрные', whiteElo: +head.WhiteElo || null, blackElo: +head.BlackElo || null };
}
export function openPgnImport() {
  const s = S(); const box = el(`<div class="modal-back"><div class="modal"><h2>Разбор по PGN</h2>
    <p class="muted" style="margin:0;font-size:14px">Подходит любая партия: с ботом, заочная, из турнира. На chess.com: партия → «Поделиться» → PGN → копировать. На Lichess: «Поделиться и экспорт» → PGN.</p>
    <textarea data-t rows="8" placeholder="Вставь PGN сюда" style="font:inherit;font-size:14px;padding:12px;border-radius:12px;border:2px solid var(--line);background:var(--bg2);color:var(--text);resize:vertical"></textarea>
    <div class="row"><button class="btn gray" style="flex:1" data-c>Отмена</button><button class="btn" style="flex:1" data-ok>Разобрать</button></div></div></div>`);
  document.body.appendChild(box); $('[data-c]', box).onclick = () => box.remove(); $('[data-t]', box).focus();
  $('[data-ok]', box).onclick = () => { try { const g = parsePgn($('[data-t]', box).value); box.remove();
      const nick = ((s.linked && s.linked.user) || s.name || '').toLowerCase(); const me = nick && g.black.toLowerCase() === nick ? 'b' : 'w';
      openAnalysis({ ...g, me, title: `${g.white} — ${g.black}` }); } catch (e) { toast('Не получилось прочитать PGN: ' + e.message); } };
}
// ---------- поиск ошибок: Stockfish на полной силе, только ходы игрока ----------
export async function findMistakes(g, onProgress) {
  const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); const fens = [ch.fen()]; const played = [];
  for (const u of g.moves) { const m = uciMove(ch, u); if (!m) break; fens.push(ch.fen()); played.push(m); }
  const res = [];
  for (let i = 0; i < played.length; i++) {
    const mine = (i % 2 === 0) === (g.me === 'w'); if (!mine || i < 6) continue;
    onProgress && onProgress(i / played.length);
    const before = await analyse(fens[i], { depth: 11 }); const after = game(fens[i + 1]).isCheckmate() ? { cp: g.me === 'w' ? 10000 : -10000 } : await analyse(fens[i + 1], { depth: 11 });
    const sgn = g.me === 'w' ? 1 : -1; const loss = winPct(cpOf(before) * sgn) - winPct(cpOf(after) * sgn);
    if (loss >= 18 && before.move && before.move !== '(none)') {
      const t = game(fens[i]); const bm = uciMove(t, before.move);
      const pieces = fens[i].split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
      const phase = i < 20 ? 'opening' : pieces <= 6 ? 'endgame' : 'middlegame';
      const motif = before.mate !== undefined && before.mate * sgn > 0 ? 'missedMate' : bm && bm.captured ? 'missedCapture' : played[i].captured ? 'badCapture' : (after.mate !== undefined && after.mate * sgn < 0) ? 'allowedMate' : 'hung';
      res.push({ id: `my-${g.id}-${i}`, fen: fens[i], line: [before.move], accept: [before.move], theme: 'mine', r: S().puzzleRating, played: played[i].san, best: bm && bm.san, loss: Math.round(loss), bestCp: cpOf(before) * sgn, phase, motif, vs: g.me === 'w' ? g.black : g.white, date: g.date, site: g.site });
    }
  }
  return res;
}
const MOTIF = { missedMate: 'Пропущенный мат', missedCapture: 'Пропущенное взятие', badCapture: 'Неудачное взятие', allowedMate: 'Допущен мат', hung: 'Зевок / слабый ход' };
const PHASE = { opening: 'Дебют', middlegame: 'Миттельшпиль', endgame: 'Эндшпиль' };

// ---------- экран ----------
export function renderLinked(v, { back }) {
  const s = S(); const L = s.linked || {};
  const p = el(`<div class="page">
    <div class="row"><button class="icon-btn" data-back>${icon('back')}</button><h2>Мои партии онлайн</h2></div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="row"><select data-site class="sel" style="flex:0 0 140px;padding:12px"><option value="chesscom" ${L.site !== 'lichess' ? 'selected' : ''}>Chess.com</option><option value="lichess" ${L.site === 'lichess' ? 'selected' : ''}>Lichess</option></select>
      <input data-user placeholder="Ник на сайте" value="${L.user || ''}" autocapitalize="off" style="flex:1;font:inherit;padding:12px;border-radius:12px;border:2px solid var(--line);background:var(--bg2);color:var(--text)"></div>
      <button class="btn wide" data-load>Загрузить партии</button>
      <p class="muted" style="font-size:13px;margin:0">Используются открытые данные сайтов: пароль не нужен. Загружаются рапид, блиц, пуля и заочные; с Lichess — и партии с ботами. Партии с ботами chess.com сайт не отдаёт — для них есть «Разбор по PGN».</p><button class="btn ghost wide" data-pgn>📋 Разбор по PGN</button>
    </div>
    <div data-out></div>
  </div>`);
  v.appendChild(p);
  $('[data-back]', p).onclick = back; $('[data-pgn]', p).onclick = () => openPgnImport();
  const out = $('[data-out]', p);
  const showStats = () => {
    const mp = s.myPuzzles || []; if (!mp.length) return '';
    const by = (k) => mp.reduce((a, x) => { a[x[k]] = (a[x[k]] || 0) + 1; return a; }, {});
    const bar = (obj, names) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div style="display:flex;gap:10px;align-items:center;margin:6px 0"><span style="width:170px">${names[k] || k}</span><div class="bar" style="flex:1"><i style="width:${n / mp.length * 100}%;background:var(--red)"></i></div><b>${n}</b></div>`).join('');
    const top = Object.entries(by('motif')).sort((a, b) => b[1] - a[1])[0];
    return `<div class="side-card"><h3>Слабые стороны</h3><div class="row" style="margin-bottom:8px">${mascotSVG('think', { size: 64 })}<p class="muted" style="margin:0">Чаще всего: <b>${MOTIF[top[0]]}</b>. ${top[0] === 'hung' ? 'Перед ходом проверяй, что атакует соперник.' : top[0] === 'missedMate' ? 'Ищи шахи первыми — среди них бывает мат!' : top[0] === 'missedCapture' ? 'Смотри на незащищённые фигуры соперника.' : 'Будь внимателен к угрозам королю.'}</p></div>
      <div class="cap">По типу ошибки</div>${bar(by('motif'), MOTIF)}<div class="cap" style="margin-top:10px">По стадии партии</div>${bar(by('phase'), PHASE)}
      <button class="btn red wide" data-train style="margin-top:12px">Тренировать мои ошибки (${mp.length})</button></div>`;
  };
  const renderList = (games, prof) => {
    out.innerHTML = `${prof ? `<div class="stat-grid" style="margin-bottom:12px">${[['rapid', 'Рапид'], ['blitz', 'Блиц'], ['bullet', 'Пуля'], ['puzzles', 'Задачи']].filter(([k]) => prof[k]).map(([k, t]) => `<div class="stat-box">${icon('rating', 28)}<div><b>${prof[k]}</b><span>${t}</span></div></div>`).join('')}</div>` : ''}
      ${showStats()}
      ${games.length ? `<div class="row" style="justify-content:space-between;margin:14px 0 6px"><div class="cap">Последние партии (${games.length})</div><button class="btn sm blue" data-scan>Найти мои ошибки</button></div>
      <div class="card" style="padding:4px 16px">${games.map((g, i) => { const won = (g.result === '1-0' && g.me === 'w') || (g.result === '0-1' && g.me === 'b'); const draw = g.result === '½-½';
        return `<div class="list-item"><span style="width:10px;height:40px;border-radius:5px;background:${won ? 'var(--green)' : draw ? 'var(--text3)' : 'var(--red)'}"></span><div style="flex:1;min-width:0"><b>${g.me === 'w' ? '⚪' : '⚫'} vs ${g.me === 'w' ? g.black : g.white} (${g.me === 'w' ? g.br : g.wr})</b><div class="muted" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${g.date} · ${g.speed || ''} · ${g.result} · ${g.opening || ''}</div></div><button class="btn sm gray" data-an="${i}">${icon('analysis')}</button></div>`; }).join('')}</div>` : ''}`;
    out.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { const g = games[+b.dataset.an]; openAnalysis({ moves: g.moves, me: g.me, white: g.white, black: g.black, whiteElo: g.wr, blackElo: g.br, title: `${g.white} — ${g.black}` }); });
    out.querySelector('[data-train]')?.addEventListener('click', () => trainMine());
    out.querySelector('[data-scan]')?.addEventListener('click', () => scan(games));
  };
  async function scan(games) {
    const n = Math.min(games.length, 8);
    if (!(await confirmBox(`Проанализировать ${n} последних партий? Это займёт 1–3 минуты.`, 'Начать', 'Отмена'))) return;
    const box = el(`<div class="modal-back"><div class="modal" style="text-align:center">${mascotSVG('think', { size: 110 })}<h2>Хоп ищет твои ошибки…</h2><div class="bar green"><i data-pb style="width:0%"></i></div><p class="muted" data-t></p></div></div>`);
    document.body.appendChild(box);
    try { await newGame(); } catch { box.remove(); toast('Движок недоступен'); return; }
    const found = []; const known = new Set((s.myPuzzles || []).map(x => x.id));
    for (let k = 0; k < n; k++) { $('[data-t]', box).textContent = `Партия ${k + 1} из ${n}`; const r = await findMistakes(games[k], (f) => { $('[data-pb]', box).style.width = ((k + f) / n * 100) + '%'; }); found.push(...r.filter(x => !known.has(x.id))); }
    s.myPuzzles = [...found, ...(s.myPuzzles || [])].slice(0, 200); store.save(); box.remove(); sfx.complete();
    toast(found.length ? `Найдено ошибок: ${found.length}. Они стали твоими личными задачами!` : 'Серьёзных ошибок не найдено — отлично!');
    renderList(games, lastProf);
  }
  let lastProf = null;
  if (s.linkedCache && s.linked) renderList(s.linkedCache, s.linkedProf);
  $('[data-load]', p).onclick = async () => {
    const site = $('[data-site]', p).value, user = $('[data-user]', p).value.trim(); if (!user) return toast('Введи ник');
    out.innerHTML = `<div class="card row">${mascotSVG('think', { size: 64 })}<p>Загружаю партии…</p></div>`;
    try {
      const [prof, games] = await Promise.all([fetchProfile(site, user).catch(() => null), fetchGames(site, user)]);
      lastProf = prof; s.linked = { site, user }; s.linkedCache = games; s.linkedProf = prof; store.save(); renderList(games, prof);
      const rr = prof && (prof.rapid || prof.blitz);
      if (rr && Math.abs(rr - s.rating) > 50 && await confirmBox(`Твой рейтинг на ${site === 'chesscom' ? 'Chess.com' : 'Lichess'}: <b>${rr}</b>. Использовать его как рейтинг в ХОД?`, 'Да', 'Нет')) { s.rating = rr; s.puzzleRating = Math.max(300, Math.round((prof.puzzles || rr) * .9)); store.save(); toast('Рейтинг обновлён'); }
    } catch (e) { out.innerHTML = `<div class="card row">${mascotSVG('sad', { size: 64 })}<p>Не удалось загрузить: ${e.message}. Проверь ник и интернет.</p></div>`; }
  };
}
export function trainMine() {
  const mp = (S().myPuzzles || []); if (!mp.length) return toast('Сначала найди свои ошибки');
  const due = new Set(store.dueReviews());
  const pick = [...mp].sort((a, b) => (due.has('p:' + b.id) ? 1 : 0) - (due.has('p:' + a.id) ? 1 : 0) || b.loss - a.loss).slice(0, 10);
  openLesson({ title: 'Мои ошибки', mode: 'review', steps: [{ t: 'say', mood: 'think', text: 'Это позиции из твоих партий, где ты ошибся. Найди ход сильнее — тот, что предлагает Stockfish!' }, ...pick.map(x => ({ t: 'line', pid: x.id }))], onDone: () => {} });
}
