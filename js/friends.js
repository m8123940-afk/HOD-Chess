// Друзья: приглашение по коду/ссылке и партии по переписке (ход передаётся ссылкой в любом мессенджере),
// а также игра вдвоём на одном устройстве. Сервер не нужен.
import { Board } from './board.js';
import * as SOC from './social.js';
import { avatarSVG } from './avatar.js';
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, modal, toast, confirmBox, confetti } from './ui.js';
import { game, uciMove, legalDests } from './rules.js';
import { openAnalysis } from './analysis.js';
import * as store from './store.js';
import { qrSVG, scanQR } from './qr.js';

const S = () => store.state();
const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
const base = () => location.origin + location.pathname;
export function myId() { const s = S(); if (!s.myId) { s.myId = Math.random().toString(36).slice(2, 10); store.save(); } return s.myId; }
const me = () => ({ i: myId(), n: S().name || 'Шахматист', a: S().avatar });
const weekXP = () => { const d = new Date(); const mon = new Date(d.toDateString()); mon.setDate(mon.getDate() - ((d.getDay() + 6) % 7)); return Object.entries(S().days).filter(([k]) => new Date(k) >= mon).reduce((a, [, x]) => a + x, 0); };
export const friendLink = () => `${base()}#f=${b64e({ ...me(), x: S().xp, s: store.streak(), r: S().rating, wx: weekXP() })}`;
const gameLink = (g) => `${base()}#g=${b64e({ id: g.id, w: g.w, b: g.b, m: g.moves.join(' '), r: g.result || null })}`;

async function share(text, url) {
  try { if (navigator.share) { await navigator.share({ title: 'ХОД — шахматы', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Ссылка скопирована — отправь её другу'); }
  catch { modal(`<h2>Отправь другу эту ссылку</h2><textarea style="width:100%;height:120px;font:inherit;border-radius:12px;border:2px solid var(--line);padding:10px;background:var(--bg2);color:var(--text)">${url}</textarea><button class="btn wide" data-close>Готово</button>`); }
}
export function addFriend(f, { notifyBack = true } = {}) {
  if (!f || !f.i || f.i === myId()) return false;
  const s = S(); s.friends = s.friends || []; const old = s.friends.find(x => x.i === f.i);
  if (old) Object.assign(old, f); else s.friends.push(f); store.save();
  // взаимная дружба: сообщаем другу, чтобы он тоже добавил нас (сработает, даже если он сейчас не в сети)
  if (notifyBack) import('./social.js').then(m => m.tellFriendAdded(f.i)).catch(() => {});
  return !old;
}
// обработка ссылок #f= и #g=
export function handleHash(onOpenGame) {
  const h = location.hash; if (!h) return false;
  try {
    if (h.startsWith('#f=')) { const f = b64d(h.slice(3)); history.replaceState(null, '', base()); if (f.i === myId()) return false; const isNew = addFriend(f); toast(isNew ? `${f.n} теперь твой друг!` : `${f.n} уже в друзьях`); sfx.unlock(); return 'friends'; }
    if (h.startsWith('#g=')) {
      const d = b64d(h.slice(3)); history.replaceState(null, '', base());
      const s = S(); s.cgames = s.cgames || []; let g = s.cgames.find(x => x.id === d.id);
      const moves = d.m ? d.m.split(' ').filter(Boolean) : [];
      if (!g) { g = { id: d.id, w: d.w, b: d.b, moves, result: d.r || null, upd: Date.now() }; s.cgames.unshift(g); }
      else if (moves.length > g.moves.length && moves.slice(0, g.moves.length).join() === g.moves.join()) { g.moves = moves; g.result = d.r || g.result; g.upd = Date.now(); }
      const opp = g.w.i === myId() ? g.b : g.w; if (opp && opp.i) addFriend({ i: opp.i, n: opp.n, a: opp.a });
      store.save(); onOpenGame && onOpenGame(g); return 'game';
    }
  } catch { toast('Ссылка повреждена'); }
  return false;
}

export function renderFriends(v, { go } = {}) {
  const s = S(); const fr = s.friends || []; const games = (s.cgames || []).slice(0, 20);
  const p = el(`<div class="page">
    <div class="row" style="justify-content:space-between"><h2>Друзья</h2></div>
    <div class="card row" style="gap:14px">${avatarSVG(s.avatar, 64)}<div style="flex:1"><b>${s.name || 'Шахматист'}</b><div class="muted" style="font-size:14px">Пригласи друга — и играйте онлайн в реальном времени или по переписке.</div></div></div>
    <div class="row"><button class="btn blue" style="flex:1" data-a="invite">${icon('profile', 22)} Пригласить</button><button class="btn ghost" style="flex:1" data-a="add">Добавить по коду</button></div>
    <div class="row"><button class="btn ghost" style="flex:1" data-a="myqr">▦ Мой QR-код</button><button class="btn ghost" style="flex:1" data-a="scan">📷 Сканировать QR</button></div>
    ${SOC.leagueHTML()}
    ${SOC.friendsRatingHTML()}
    <button class="tile big" style="--c:var(--purple);--cd:var(--purple-d)" data-a="local"><div class="ti">${icon('play', 34)}</div><div><b>Вдвоём на одном устройстве</b><br><span>Передавайте телефон или играйте за ноутбуком</span></div></button>
    ${games.length ? `<div class="cap">Партии с друзьями</div><div class="card" style="padding:4px 16px">${games.map(g => { const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); g.moves.forEach(u => uciMove(ch, u)); const myC = g.w.i === myId() ? 'w' : 'b'; const opp = myC === 'w' ? g.b : g.w; const st = g.result ? 'Партия окончена' : !opp || !opp.i ? 'Ждём соперника' : ch.turn() === myC ? '<b style="color:var(--green)">Твой ход</b>' : 'Ход соперника'; return `<div class="list-item" data-g="${g.id}" style="cursor:pointer">${avatarSVG(opp && opp.a, 44)}<div style="flex:1"><b>${opp && opp.n || 'Приглашение'}</b><div class="muted" style="font-size:14px">${st} · ход ${Math.floor(g.moves.length / 2) + 1}</div></div>${icon('next')}</div>`; }).join('')}</div>` : ''}
    <div class="cap">Мои друзья (${fr.length})</div>
    ${fr.length ? `<div class="card" style="padding:4px 16px">${fr.map(f => `<div class="list-item" data-fi="${f.i}"><span class="av-on">${avatarSVG(f.a, 48)}${SOC.isOnline(f.i) ? '<i class="on-dot"></i>' : ''}</span><div style="flex:1"><b>${f.n}</b>${SOC.isOnline(f.i) ? ' <span class="tag on">в сети</span>' : ''}<div class="muted" style="font-size:13px">${f.x != null ? `${f.x} опыта · серия ${f.s || 0} · рейтинг ${f.r || '—'}` : 'друг'}</div></div><button class="btn sm blue" data-on="${f.i}" title="Сыграть онлайн сейчас">Онлайн</button><button class="btn sm ghost" data-c="${f.i}" title="Партия по переписке">✉</button><button class="icon-btn" data-rm="${f.i}" title="Удалить">${icon('close')}</button></div>`).join('')}</div>`
      : `<div class="card row">${mascotSVG('wave', { size: 80 })}<p class="muted" style="margin:0">Друзей пока нет. Нажми «Пригласить» и отправь ссылку — когда друг откроет её, ты появишься у него в друзьях. Пусть он пришлёт свою ссылку тебе.</p></div>`}
    <p class="muted" style="font-size:13px">Как это работает: сделай ход → ХОД создаст ссылку → отправь её в Telegram/WhatsApp. Друг открывает ссылку, отвечает и присылает свою. Прогресс друзей обновляется, когда они присылают новую ссылку.</p>
  </div>`);
  v.appendChild(p); SOC.markLeagueSeen();
  // живое обновление: друг зашёл или вышел из сети
  let rt = null; const offP = SOC.onPresence(() => { if (!p.isConnected) return offP(); if (document.querySelector('.modal-back')) return; clearTimeout(rt); rt = setTimeout(() => { if (p.isConnected) { v.innerHTML = ''; renderFriends(v, { go }); } }, 400); });
  p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    sfx.tap(); const a = b.dataset.a;
    if (a === 'invite') share('Давай учиться шахматам вместе в ХОД!', friendLink());
    if (a === 'add') { const m = modal(`<h2>Добавить друга</h2><p class="muted" style="margin:0">Вставь ссылку-приглашение, которую прислал друг.</p><input data-in placeholder="https://…#f=…" style="font:inherit;padding:14px;border-radius:14px;border:2px solid var(--line);background:var(--bg2);color:var(--text)"><button class="btn wide" data-ok>Добавить</button>`); $('[data-ok]', m.el).onclick = () => { const t = $('[data-in]', m.el).value.trim(); const i = t.indexOf('#'); if (i >= 0) { location.hash = t.slice(i); m.close(); const r = handleHash((g) => openCorr(v, g, go)); if (r === 'friends') { v.innerHTML = ''; renderFriends(v, { go }); } } else toast('Это не похоже на ссылку ХОД'); }; }
    if (a === 'myqr') modal(`<h2 style="text-align:center">Мой QR-код</h2><div style="display:grid;place-items:center">${qrSVG(friendLink(), 260)}</div><p class="muted" style="text-align:center;margin:0">Пусть друг откроет ХОД → Друзья → «Сканировать QR».</p><button class="btn wide" data-close>Готово</button>`);
    if (a === 'scan') scanQR().then(txt => { if (!txt) return; const i = txt.indexOf('#'); if (i < 0) return toast('Это не QR-код ХОД'); location.hash = txt.slice(i); const r = handleHash((g) => openCorr(v, g, go)); if (r === 'friends') { v.innerHTML = ''; renderFriends(v, { go }); } });
    if (a === 'local') { v.innerHTML = ''; openLocal(v, go); }
  });
  p.querySelectorAll('[data-g]').forEach(x => x.onclick = () => openCorr(v, (S().cgames || []).find(g => g.id === x.dataset.g), go));
  p.querySelectorAll('[data-rm]').forEach(x => x.onclick = async () => { if (await confirmBox('Удалить друга?', 'Удалить')) { s.friends = fr.filter(f => f.i !== x.dataset.rm); store.save(); v.innerHTML = ''; renderFriends(v, { go }); } });
  p.querySelectorAll('[data-on]').forEach(x => x.onclick = () => { sfx.tap(); const f = fr.find(y => y.i === x.dataset.on); import('./online.js').then(m => m.challengeFriend(f, S().lastTc || '5+0')); });
  p.querySelectorAll('[data-c]').forEach(x => x.onclick = () => {
    const f = fr.find(y => y.i === x.dataset.c); const white = Math.random() < .5;
    const g = { id: Math.random().toString(36).slice(2, 10), w: white ? me() : { i: f.i, n: f.n, a: f.a }, b: white ? { i: f.i, n: f.n, a: f.a } : me(), moves: [], result: null, upd: Date.now() };
    s.cgames = [g, ...(s.cgames || [])]; store.save();
    if (!white) { share(`${me().n} вызывает тебя на партию в ХОД! Ты играешь белыми.`, gameLink(g)); }
    openCorr(v, g, go);
  });
}

function gameView(v, { title, top, bottom, orient }) {
  v.innerHTML = '';
  const root = el(`<div class="play-layout"><div class="board-col" style="display:flex;flex-direction:column;gap:10px">
    <div class="play-bar"><div class="player">${top}</div></div><div data-board></div><div class="play-bar"><div class="player">${bottom}</div></div></div>
    <div class="side"><div class="speech" style="padding:0 12px" data-say></div><div class="moves" data-moves></div><div class="row" style="padding:0 12px;flex-wrap:wrap" data-btns></div></div></div>`);
  v.appendChild(root); const b = new Board($('[data-board]', root), { orientation: orient });
  return { root, b, say: (mood, t) => { $('[data-say]', root).innerHTML = `${mascotSVG(mood, { size: 56 })}<div class="bubble">${t}</div>`; } };
}
const kingSq = (ch, c) => { for (const r of ch.board()) for (const p of r) if (p && p.type === 'k' && p.color === c) return p.square; };
function sync(ch, b, root, m) {
  b.set(ch.fen()); b.setMarks({ last: m ? [m.from, m.to] : [], check: ch.inCheck() ? kingSq(ch, ch.turn()) : null });
  const h = ch.history(); let out = ''; for (let i = 0; i < h.length; i += 2) out += `<span><b>${i / 2 + 1}.</b> ${h[i]} ${h[i + 1] || ''}</span>`; $('[data-moves]', root).innerHTML = out;
}
const resultText = (ch) => ch.isCheckmate() ? (ch.turn() === 'w' ? '0-1' : '1-0') : '½-½';

// партия по переписке
export function openCorr(v, g, go) {
  if (!g) return; const myC = g.w.i === myId() ? 'w' : 'b'; const opp = myC === 'w' ? g.b : g.w;
  const pl = (x, c) => `<div class="av">${avatarSVG(x && x.a, 38)}</div><div>${x && x.n || 'Ждём соперника'} <span class="muted">· ${c === 'w' ? 'белые' : 'чёрные'}</span></div>`;
  const { root, b, say } = gameView(v, { top: pl(opp, myC === 'w' ? 'b' : 'w'), bottom: pl(me(), myC), orient: myC });
  const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); let last = null; g.moves.forEach(u => { last = uciMove(ch, u); });
  sync(ch, b, root, last);
  const btns = $('[data-btns]', root);
  const status = () => {
    if (g.result || ch.isGameOver()) { say(ch.isCheckmate() && ch.turn() !== myC ? 'cheer' : 'happy', `Партия окончена: <b>${g.result || resultText(ch)}</b>. Посмотри анализ!`); return; }
    say(ch.turn() === myC ? 'think' : 'sleep', ch.turn() === myC ? 'Твой ход! После хода отправь ссылку другу.' : `Ждём ход от ${opp.n || 'соперника'}. Когда он пришлёт ссылку — открой её.`);
  };
  btns.innerHTML = `<button class="btn blue sm" data-a="send">Отправить ссылку</button><button class="btn gray sm" data-a="an">Анализ</button><button class="btn gray sm" data-a="flip">${icon('flip')}</button><button class="btn gray sm" style="--fg:var(--red)" data-a="resign">${icon('flag')}</button><button class="btn gray sm" data-a="back">Назад</button>`;
  b.setDests((sq) => { if (g.result || ch.isGameOver() || ch.turn() !== myC) return []; const p = ch.get(sq); return p && p.color === myC ? legalDests(ch, sq) : []; });
  b.onMove = (f, t, pr) => {
    const m = uciMove(ch, f + t + (pr || '')); if (!m) return; m.captured ? sfx.capture() : sfx.move();
    g.moves.push(m.from + m.to + (m.promotion || '')); g.upd = Date.now(); if (ch.isGameOver()) { g.result = resultText(ch); finish(); }
    store.save(); sync(ch, b, root, m); status();
    share(ch.isGameOver() ? 'Партия окончена! Посмотри итог:' : `Мой ход ${m.san}! Твоя очередь:`, gameLink(g));
  };
  function finish() { const s = S(); s.stats.games++; if (ch.isCheckmate() && ch.turn() !== myC) { s.stats.wins++; confetti(); sfx.complete(); } store.addXP(10); saveGame(g.moves, myC, g.w.n, g.b.n, g.result, 'friend'); }
  btns.querySelectorAll('[data-a]').forEach(x => x.onclick = async () => {
    const a = x.dataset.a; sfx.tap();
    if (a === 'send') share('Наша партия в ХОД:', gameLink(g));
    if (a === 'an') openAnalysis({ moves: g.moves, me: myC, white: g.w.n, black: g.b.n || 'Соперник' });
    if (a === 'flip') b.flip();
    if (a === 'resign' && !g.result && await confirmBox('Сдаться в этой партии?', 'Сдаться')) { g.result = myC === 'w' ? '0-1' : '1-0'; store.save(); status(); share('Я сдаюсь — хорошая партия!', gameLink(g)); }
    if (a === 'back') { v.innerHTML = ''; renderFriends(v, { go }); }
  });
  status();
}

// вдвоём на одном устройстве
function openLocal(v, go) {
  const pl = (n, c) => `<div class="av">${c === 'w' ? '<img src="assets/pieces/cburnett/wK.svg" style="width:34px">' : '<img src="assets/pieces/cburnett/bK.svg" style="width:34px">'}</div><div>${n}</div>`;
  const { root, b, say } = gameView(v, { top: pl('Игрок 2', 'b'), bottom: pl('Игрок 1', 'w'), orient: 'w' });
  const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); let autoFlip = false; const moves = [];
  sync(ch, b, root, null); say('wave', 'Белые ходят первыми. Удачи обоим!');
  b.setDests((sq) => { if (ch.isGameOver()) return []; const p = ch.get(sq); return p && p.color === ch.turn() ? legalDests(ch, sq) : []; });
  b.onMove = (f, t, pr) => {
    const m = uciMove(ch, f + t + (pr || '')); if (!m) return; moves.push(m.from + m.to + (m.promotion || '')); ch.inCheck() ? sfx.check() : m.captured ? sfx.capture() : sfx.move(); sync(ch, b, root, m);
    if (ch.isGameOver()) { const r = resultText(ch); say('cheer', `Конец партии: <b>${r}</b>${ch.isCheckmate() ? ' — мат!' : ''}`); confetti(); saveGame(moves, 'w', 'Игрок 1', 'Игрок 2', r, 'local'); return; }
    say('happy', ch.turn() === 'w' ? 'Ход белых.' : 'Ход чёрных.');
    if (autoFlip) setTimeout(() => b.flip(ch.turn()), 350);
  };
  const btns = $('[data-btns]', root);
  btns.innerHTML = `<button class="btn gray sm" data-a="undo">${icon('undo')}</button><button class="btn gray sm" data-a="flip">${icon('flip')}</button><button class="btn gray sm" data-a="auto">Авто-поворот: выкл</button><button class="btn gray sm" data-a="an">Анализ</button><button class="btn gray sm" data-a="back">Назад</button>`;
  btns.querySelectorAll('[data-a]').forEach(x => x.onclick = () => {
    const a = x.dataset.a; sfx.tap();
    if (a === 'undo' && moves.length) { ch.undo(); moves.pop(); const h = ch.history({ verbose: true }); sync(ch, b, root, h[h.length - 1]); }
    if (a === 'flip') b.flip();
    if (a === 'auto') { autoFlip = !autoFlip; x.textContent = 'Авто-поворот: ' + (autoFlip ? 'вкл' : 'выкл'); }
    if (a === 'an') openAnalysis({ moves, me: 'w', white: 'Игрок 1', black: 'Игрок 2' });
    if (a === 'back') { v.innerHTML = ''; renderFriends(v, { go }); }
  });
}
export function saveGame(moves, me, white, black, result, mode) {
  const s = S(); s.games = [{ id: Date.now().toString(36), date: store.dayKey(), moves: [...moves], me, white, black, result, mode }, ...(s.games || [])].slice(0, 30); store.save();
}

// Лига друзей: опыт за неделю (у друзей — по их последней ссылке)
function leagueHTML() {
  const s = S(); const d = new Date(); const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const wk = Object.entries(s.days).filter(([k]) => new Date(k) >= new Date(monday.toDateString())).reduce((a, [, x]) => a + x, 0);
  const rows = [{ n: s.name || 'Ты', a: s.avatar, x: wk, me: true }, ...(s.friends || []).map(f => ({ n: f.n, a: f.a, x: f.wx || 0 }))].sort((a, b) => b.x - a.x);
  if (rows.length < 2) return '';
  return `<div class="cap">Лига друзей · эта неделя</div><div class="card" style="padding:4px 16px">${rows.map((r, i) => `<div class="list-item" style="${r.me ? 'background:var(--blue-l);margin:0 -16px;padding:14px 16px' : ''}"><b style="width:22px;color:${i === 0 ? 'var(--yellow-d)' : 'var(--text3)'}">${i + 1}</b>${avatarSVG(r.a, 40)}<b style="flex:1">${r.n}</b><span class="muted">${r.x} оп.</span></div>`).join('')}</div>`;
}
