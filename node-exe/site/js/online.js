// Онлайн-игра в реальном времени без своего сервера.
// Сообщения идут через бесплатный публичный MQTT-брокер по защищённому WebSocket (wss).
// Темы: hod5/lobby/<контроль> — поиск соперника; hod5/u/<id> — личные сообщения;
// hod5/room/<код> — комната по коду; hod5/g/<id партии> — ходы.
import mqtt from './vendor/mqtt.esm.js';
import { Board } from './board.js';
import { mascotSVG } from './mascot.js';
import { avatarSVG } from './avatar.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, toast, modal, confirmBox, confetti } from './ui.js';
import { game, uciMove, legalDests } from './rules.js';
import * as store from './store.js';
import { myId, saveGame } from './friends.js';
import { openAnalysis } from './analysis.js';
import { pickLine } from './hop.js';

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const P = 'hod5/';
export const TCS = [['1+0', 'Пуля', 1, 0], ['3+2', 'Блиц', 3, 2], ['5+0', 'Блиц', 5, 0], ['10+0', 'Рапид', 10, 0], ['15+10', 'Рапид', 15, 10]];
const S = () => store.state();
const meInfo = () => ({ i: myId(), n: S().name || 'Шахматист', a: S().avatar, r: onlineRating() });
export const onlineRating = () => S().onlineRating || Math.max(400, S().rating || 400);
const rid = () => Math.random().toString(36).slice(2, 10);

// ---------- подключение ----------
let client = null, connecting = null, status = 'off';
const handlers = new Map(); // topic -> Set(fn)
const statusL = new Set();
const setStatus = (s) => { status = s; statusL.forEach(f => f(s)); };
export const onStatus = (f) => { statusL.add(f); f(status); return () => statusL.delete(f); };

function brokerList() { try { const b = localStorage.getItem('hod_broker'); if (b) return [b]; } catch {} return BROKERS; }
export function connect() {
  if (client && client.connected) return Promise.resolve(client);
  if (connecting) return connecting;
  setStatus('connecting');
  connecting = new Promise((res, rej) => {
    const list = brokerList(); let k = 0;
    const tryOne = () => {
      if (k >= list.length) { connecting = null; setStatus('fail'); return rej(new Error('no broker')); }
      const url = list[k++];
      const c = mqtt.connect(url, { clientId: 'hod_' + myId() + '_' + rid().slice(0, 4), clean: true, connectTimeout: 6000, reconnectPeriod: 0, keepalive: 30, will: { topic: P + 'p/' + myId(), payload: JSON.stringify({ on: 0, ts: Date.now() }), qos: 1, retain: true } });
      let done = false;
      const fail = () => { if (done) return; done = true; try { c.end(true); } catch {} tryOne(); };
      const t = setTimeout(fail, 7000);
      c.on('error', fail);
      c.on('connect', () => {
        if (done) return; done = true; clearTimeout(t); client = c; connecting = null; setStatus('on');
        c.options.reconnectPeriod = 3000; // после первого успеха — переподключаемся сами
        c.on('message', (topic, buf) => { if (!buf.length) return; let m; try { m = JSON.parse(buf.toString()); } catch { return; }
          for (const [tp, hs] of handlers) if (tp === topic || (tp.endsWith('/+') && topic.startsWith(tp.slice(0, -1)) && !topic.slice(tp.length - 1).includes('/'))) hs.forEach(f => f(m, topic)); });
        c.on('close', () => setStatus('reconnecting'));
        c.on('reconnect', () => setStatus('reconnecting'));
        c.on('connect', () => { setStatus('on'); connL.forEach(f => { try { f(c); } catch {} }); for (const tp of handlers.keys()) c.subscribe(tp, { qos: 1 }); });
        for (const tp of handlers.keys()) c.subscribe(tp, { qos: 1 }); // подписки, сделанные до подключения
        sub(P + 'u/' + myId(), personal);
        connL.forEach(f => { try { f(c); } catch {} });
        res(c);
      });
    };
    tryOne();
  });
  return connecting;
}
const connL = new Set();
export const onConnect = (f) => { connL.add(f); if (client && client.connected) f(client); return () => connL.delete(f); };
export function sub(topic, fn) { if (!handlers.has(topic)) { handlers.set(topic, new Set()); client && client.subscribe(topic, { qos: 1 }); } handlers.get(topic).add(fn); return () => unsub(topic, fn); }
function unsub(topic, fn) { const h = handlers.get(topic); if (!h) return; h.delete(fn); if (!h.size) { handlers.delete(topic); client && client.unsubscribe(topic); } }
export function pub(topic, m, opts = {}) { if (!client) return; const { raw, ...o } = opts; client.publish(topic, raw ? m : JSON.stringify({ ...m, from: m.from || myId(), ts: Date.now() }), { qos: 1, ...o }); }

// ---------- личные сообщения: вызовы от друзей ----------
const personalL = new Set();
function personal(m) {
  personalL.forEach(f => f(m));
  if (m.t === 'invite' && m.p && !current) {
    sfx.correct && sfx.correct();
    if (document.hidden) notify(`${m.p.n} вызывает тебя на партию!`, `Контроль ${m.tc}. Открой ХОД, чтобы принять.`);
    const mm = modal(`<div style="text-align:center">${avatarSVG(m.p.a, 90)}</div><h2 style="text-align:center">${esc(m.p.n)} вызывает тебя!</h2><p class="muted" style="text-align:center;margin:0">Контроль ${m.tc} · рейтинг ${m.p.r}</p><div class="row"><button class="btn gray" style="flex:1" data-no>Отказаться</button><button class="btn" style="flex:1" data-yes>Играть</button></div>`);
    $('[data-no]', mm.el).onclick = () => { pub(P + 'u/' + m.p.i, { t: 'decline', gid: m.gid }); mm.close(); };
    $('[data-yes]', mm.el).onclick = () => { mm.close(); pub(P + 'u/' + m.p.i, { t: 'accept', gid: m.gid, p: meInfo() }); startOnline({ gid: m.gid, color: m.white === myId() ? 'w' : 'b', opp: m.p, tc: m.tc }); };
  }
}
const esc = (t) => String(t || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// Подключиться при запуске, чтобы друзья могли вызвать тебя (тихо, без ошибок)
export function autoConnect() { if (S().settings && S().settings.online === false) return; connect().catch(() => {}); }

// ---------- поиск соперника ----------
let seeking = null;
function stopSeek() { if (!seeking) return; clearInterval(seeking.timer); seeking.off && seeking.off(); seeking.offP && seeking.offP(); seeking = null; }
function quickMatch(tc, onFound, onCount) {
  stopSeek();
  const lobby = P + 'lobby/' + tc.replace('+', '_'); const t0 = Date.now(); const seen = new Map();
  const st = seeking = { tc, pending: null, timer: null };
  const window_ = () => 150 + Math.min(600, (Date.now() - t0) / 1000 * 25); // окно рейтинга растёт со временем
  const found = (gid, color, opp) => { if (seeking !== st) return; stopSeek(); onFound({ gid, color, opp, tc }); };
  st.off = sub(lobby, (m) => {
    if (m.from === myId() || m.t !== 'seek' || seeking !== st) return;
    seen.set(m.from, Date.now()); onCount && onCount([...seen.values()].filter(x => Date.now() - x < 6000).length);
    if (st.pending || Math.abs((m.p.r || 0) - onlineRating()) > window_()) return;
    if (myId() < m.from) { // предлагает тот, у кого id меньше — так оба не предложат одновременно
      const gid = rid(), white = Math.random() < .5 ? myId() : m.from;
      st.pending = { gid, white, to: m.from, until: Date.now() + 4000 };
      pub(P + 'u/' + m.from, { t: 'offer', gid, tc, white, p: meInfo() });
    }
  });
  st.offP = (() => { const f = (m) => {
    if (seeking !== st) return;
    if (m.t === 'offer' && m.tc === tc && !st.pending) { pub(P + 'u/' + m.from, { t: 'accept', gid: m.gid, p: meInfo() }); found(m.gid, m.white === myId() ? 'w' : 'b', m.p); }
    if (m.t === 'accept' && st.pending && m.gid === st.pending.gid) found(m.gid, st.pending.white === myId() ? 'w' : 'b', m.p);
  }; personalL.add(f); return () => personalL.delete(f); })();
  const beat = () => { if (st.pending && Date.now() > st.pending.until) st.pending = null; pub(lobby, { t: 'seek', p: meInfo() }); };
  beat(); st.timer = setInterval(beat, 2000);
}

// ---------- комната по коду ----------
function hostRoom(tc, onFound) {
  stopSeek(); const code = String(Math.floor(1000 + Math.random() * 9000)); const topic = P + 'room/' + code;
  const st = seeking = { tc, timer: null };
  st.off = sub(topic, (m) => {
    if (m.t !== 'join' || m.from === myId() || seeking !== st) return;
    const gid = rid(), white = Math.random() < .5 ? myId() : m.from;
    pub(P + 'u/' + m.from, { t: 'start', gid, tc, white, p: meInfo(), code });
    stopSeek(); onFound({ gid, color: white === myId() ? 'w' : 'b', opp: m.p, tc });
  });
  return code;
}
function joinRoom(code, onFound, onFail) {
  stopSeek(); const st = seeking = { timer: null };
  const f = (m) => { if (m.t === 'start' && m.code === code && seeking === st) { stopSeek(); onFound({ gid: m.gid, color: m.white === myId() ? 'w' : 'b', opp: m.p, tc: m.tc }); } };
  personalL.add(f); st.offP = () => personalL.delete(f);
  let n = 0; const send = () => { if (++n > 8) { stopSeek(); onFail(); return; } pub(P + 'room/' + code, { t: 'join', p: meInfo() }); };
  send(); st.timer = setInterval(send, 1500);
}

// ---------- вызов друга ----------
export async function challengeFriend(f, tc = '5+0') {
  try { await connect(); } catch { toast('Нет связи с сервером онлайн-игры'); return; }
  const gid = rid(), white = Math.random() < .5 ? myId() : f.i;
  const mm = modal(`<div style="text-align:center">${mascotSVG('think', { size: 90 })}</div><h2 style="text-align:center">Ждём ${esc(f.n)}…</h2><p class="muted" style="text-align:center;margin:0">Вызов придёт, если у друга сейчас открыт ХОД. Контроль ${tc}.</p><button class="btn gray wide" data-close>Отменить</button>`, { onClose: () => { personalL.delete(h); clearInterval(tm); } });
  const h = (m) => {
    if (m.gid !== gid) return;
    if (m.t === 'accept') { personalL.delete(h); clearInterval(tm); mm.close(); startOnline({ gid, color: white === myId() ? 'w' : 'b', opp: m.p, tc }); }
    if (m.t === 'decline') { personalL.delete(h); clearInterval(tm); mm.close(); toast(`${f.n} сейчас не может играть`); }
  };
  personalL.add(h);
  const send = () => pub(P + 'u/' + f.i, { t: 'invite', gid, tc, white, p: meInfo() });
  send(); const tm = setInterval(send, 5000);
}

// ---------- экран «Онлайн» ----------
let goRef = null, viewRef = null;
export function renderOnline(v, { go } = {}) {
  goRef = go; viewRef = v;
  const s = S(); let tc = s.lastTc || '5+0';
  const p = el(`<div class="page">
    <div class="row">${mascotSVG('cool', { size: 100 })}<div style="flex:1"><h2>Онлайн с людьми</h2><p class="muted" style="margin:6px 0 0">Настоящие соперники в реальном времени. Рейтинг онлайн: <b>${onlineRating()}</b></p></div></div>
    <div class="online-st" data-st></div>
    <div class="cap">Контроль времени</div>
    <div class="tcs">${TCS.map(([k, n]) => `<button class="tc ${k === tc ? 'sel' : ''}" data-tc="${k}"><b>${k}</b><span>${n}</span></button>`).join('')}</div>
    <button class="btn wide" data-a="quick">⚡ Найти соперника</button>
    <div class="row"><button class="btn ghost" style="flex:1" data-a="host">Создать комнату</button><button class="btn ghost" style="flex:1" data-a="join">Войти по коду</button></div>
    <p class="muted" style="font-size:13px;margin:0">Вызвать друга можно во вкладке «Друзья» — кнопка «Онлайн». Связь идёт через бесплатный открытый сервер, поэтому не пиши в чате личные данные.</p>
    ${(s.games || []).filter(g => g.mode === 'online').length ? `<div class="cap">Последние онлайн-партии</div><div class="card" style="padding:4px 16px">${(s.games || []).filter(g => g.mode === 'online').slice(0, 6).map(g => `<div class="list-item" data-an="${g.id}" style="cursor:pointer"><span style="flex:1">${esc(g.white)} — ${esc(g.black)}</span><b>${g.result}</b>${icon('analysis', 22)}</div>`).join('')}</div>` : ''}
  </div>`);
  v.appendChild(p);
  const stEl = $('[data-st]', p);
  const off = onStatus((st) => { if (!stEl.isConnected) return off(); stEl.innerHTML = { on: '<i class="dot on"></i> Подключено к серверу', connecting: '<i class="dot"></i> Подключаемся…', reconnecting: '<i class="dot"></i> Переподключаемся…', fail: '<i class="dot bad"></i> Сервер недоступен. Проверь интернет и попробуй ещё раз.', off: '<i class="dot"></i> Не подключено' }[st]; });
  connect().catch(() => {});
  p.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => { sfx.tap(); tc = b.dataset.tc; s.lastTc = tc; store.save(); p.querySelectorAll('[data-tc]').forEach(x => x.classList.toggle('sel', x === b)); });
  p.querySelectorAll('[data-an]').forEach(x => x.onclick = () => { const g = s.games.find(y => y.id === x.dataset.an); if (g) openAnalysis({ moves: g.moves, me: g.me, white: g.white, black: g.black }); });
  const waitBox = (title, sub2) => modal(`<div style="text-align:center">${mascotSVG('think', { size: 90 })}</div><h2 style="text-align:center">${title}</h2><p class="muted" style="text-align:center;margin:0" data-sub>${sub2}</p><button class="btn gray wide" data-close>Отменить</button>`, { onClose: stopSeek });
  const begin = (info) => { document.querySelectorAll('.modal-back').forEach(x => x.remove()); startOnline(info); };
  p.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    sfx.tap(); const a = b.dataset.a;
    try { await connect(); } catch { toast('Не удалось подключиться к серверу онлайн-игры'); return; }
    if (a === 'quick') { const m = waitBox('Ищем соперника…', `Контроль ${tc}. Обычно это занимает до минуты.`);
      setTimeout(() => { if (!seeking || !m.el.isConnected) return; const box = el(`<div class="no-opp"><p class="muted" style="margin:0">Сейчас мало игроков онлайн. Можно подождать или сыграть с ботом своего уровня.</p><button class="btn blue wide" data-bot>🤖 Играть с ботом (~${onlineRating()})</button></div>`); m.el.querySelector('[data-close]').before(box); $('[data-bot]', box).onclick = () => { stopSeek(); m.close(); goRef && goRef('play'); toast('Выбери уровень бота и нажми «Играть»'); }; }, 25000); quickMatch(tc, begin, (n) => { const x = $('[data-sub]', m.el); if (x) x.textContent = `Контроль ${tc}. Сейчас ищут игру: ${n + 1}`; }); }
    if (a === 'host') { const code = hostRoom(tc, begin); waitBox(`Код комнаты: <span class="room-code">${code}</span>`, `Скажи этот код другу. Он нажмёт «Войти по коду». Контроль ${tc}.`); }
    if (a === 'join') {
      const m = modal(`<h2>Войти по коду</h2><input data-in inputmode="numeric" maxlength="4" placeholder="1234" class="code-in"><button class="btn wide" data-ok>Войти</button>`);
      $('[data-ok]', m.el).onclick = () => { const code = $('[data-in]', m.el).value.trim(); if (!/^\d{4}$/.test(code)) return toast('Код — 4 цифры'); m.close(); waitBox('Подключаемся к комнате…', 'Код ' + code); joinRoom(code, begin, () => { document.querySelectorAll('.modal-back').forEach(x => x.remove()); toast('Комната не найдена. Проверь код — создатель комнаты должен ждать.'); }); };
    }
  });
}

// ---------- сама партия ----------
let current = null;
const fmt = (ms) => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : (ms < 10000 ? (ms / 1000).toFixed(1) : String(s)); };
const kingSq = (ch, c) => { for (const r of ch.board()) for (const p of r) if (p && p.type === 'k' && p.color === c) return p.square; };
const QUICK = ['Удачи! 🍀', 'Хороший ход 👍', 'Ой! 😅', 'Спасибо за игру 🤝', 'Ещё партию? 🔁'];

export function startOnline({ gid, color, opp, tc }) {
  if (current) current.destroy();
  const v = viewRef || $('#view'); v.innerHTML = '';
  const [mins, inc] = (tc || '5+0').split('+').map(Number);
  const ch = game('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const clock = { w: mins * 60000, b: mins * 60000, run: null, last: Date.now() };
  const moves = []; let over = false, lastSeen = Date.now(), drawOffered = false;
  const myName = S().name || 'Ты';
  const root = el(`<div class="play-layout"><div class="board-col" style="display:flex;flex-direction:column;gap:10px">
    <div class="play-bar"><div class="player"><div class="av">${avatarSVG(opp.a, 34)}</div><div>${esc(opp.n)} <span class="muted">· ${opp.r || '?'}</span> <i class="dot on" data-od></i></div></div><div class="clock" data-cl="${color === 'w' ? 'b' : 'w'}"></div></div>
    <div data-board></div>
    <div class="play-bar"><div class="player"><div class="av">${avatarSVG(S().avatar, 34)}</div><div>${esc(myName)} <span class="muted">· ${onlineRating()}</span></div></div><div class="clock" data-cl="${color}"></div></div>
  </div>
  <div class="side">
    <div class="speech" style="padding:0 12px" data-say></div>
    <div class="moves" data-moves></div>
    <div class="quick-chat" data-qc>${QUICK.map((q, i) => `<button data-q="${i}">${q}</button>`).join('')}</div>
    <div class="row" style="padding:0 12px;flex-wrap:wrap">
      <button class="btn gray sm" data-a="draw" title="Предложить ничью">½</button>
      <button class="btn gray sm" data-a="flip" title="Перевернуть доску">${icon('flip')}</button>
      <button class="btn gray sm" data-a="resign" title="Сдаться">${icon('flag')}</button>
    </div>
  </div></div>`);
  v.appendChild(root);
  const b = new Board($('[data-board]', root), { orientation: color });
  b.set(ch.fen(), false);
  b.setDests((sq) => { if (over || ch.turn() !== color) return []; const pc = ch.get(sq); return pc && pc.color === color ? legalDests(ch, sq) : []; });
  const say = (mood, t) => { $('[data-say]', root).innerHTML = `${mascotSVG(mood, { size: 56 })}<div class="bubble">${t}</div>`; };
  say('wave', `Соперник найден! Ты играешь ${color === 'w' ? 'белыми — твой ход' : 'чёрными'}. ${pickLine('online')}`);
  sfx.correct && sfx.correct();
  const topic = P + 'g/' + gid;

  const sync = () => {
    const m = moves.length ? ch.history({ verbose: true }).slice(-1)[0] : null;
    b.set(ch.fen()); b.setMarks({ last: m ? [m.from, m.to] : [], check: ch.inCheck() ? kingSq(ch, ch.turn()) : null });
    const h = ch.history(); let out = ''; for (let i = 0; i < h.length; i += 2) out += `<span><b>${i / 2 + 1}.</b> ${h[i]} ${h[i + 1] || ''}</span>`; $('[data-moves]', root).innerHTML = out;
    b.enabled = !over;
  };
  b.premove = { color, active: () => !over && ch.turn() !== color };
  const drawClocks = () => { for (const c of ['w', 'b']) { const e = root.querySelector(`[data-cl="${c}"]`); let ms = clock[c]; if (!over && moves.length >= 2 && ch.turn() === c) ms -= Date.now() - clock.last; e.textContent = fmt(ms); e.classList.toggle('on', !over && ch.turn() === c); e.classList.toggle('low', ms < 20000); } };
  const tick = setInterval(() => {
    drawClocks();
    if (over) return;
    if (moves.length >= 2) { const t = ch.turn(); const left = clock[t] - (Date.now() - clock.last); if (left <= 0) { if (t === color) finish(color === 'w' ? '0-1' : '1-0', 'Время вышло'); else { pub(topic, { t: 'flag' }); finish(color === 'w' ? '1-0' : '0-1', 'У соперника кончилось время'); } } }
    const gone = Date.now() - lastSeen; $('[data-od]', root).className = 'dot ' + (gone < 15000 ? 'on' : 'bad');
    if (gone > 60000 && !over) { finish(color === 'w' ? '1-0' : '0-1', 'Соперник отключился'); }
  }, 200);
  const ping = setInterval(() => pub(topic, { t: 'ping', n: moves.length }), 5000);

  const applyMove = (uci, mine) => {
    const by = ch.turn(); const mv = uciMove(ch, uci); if (!mv) return false;
    if (moves.length >= 2) { clock[by] -= Date.now() - clock.last; clock[by] += inc * 1000; }
    clock.last = Date.now(); moves.push(uci);
    if (ch.inCheck()) sfx.check(); else if (mv.captured) sfx.capture(); else sfx.move();
    sync(); drawClocks();
    if (ch.isGameOver()) finish(ch.isCheckmate() ? (ch.turn() === 'w' ? '0-1' : '1-0') : '½-½', ch.isCheckmate() ? 'Мат!' : 'Ничья');
    if (!mine && !over) setTimeout(() => b.runPremove(), 30);
    if (!mine && !over) say('think', ['Твой ход!', 'Соперник сходил. Что он задумал?', 'Проверь шахи, взятия и угрозы.'][Math.floor(Math.random() * 3)]);
    return true;
  };
  b.onMove = (f, t, pr) => {
    if (over || ch.turn() !== color) return;
    const uci = f + t + (pr || ''); const ply = moves.length;
    if (!applyMove(uci, true)) { sync(); return; }
    const msg = { t: 'move', ply, uci, cl: clock[color] }; pub(topic, msg);
    // надёжная доставка: повторяем ход, пока соперник не подтвердит
    clearInterval(resend); unacked = ply; resend = setInterval(() => { if (over || unacked !== ply) return clearInterval(resend); pub(topic, msg); }, 2500);
  };
  let resend = null, unacked = -1;
  const off = sub(topic, (m) => {
    if (m.from === myId()) return; lastSeen = Date.now();
    if (m.t === 'ack' && m.ply === unacked) { unacked = -1; clearInterval(resend); }
    if (m.t === 'move') { if (m.ply <= moves.length) pub(topic, { t: 'ack', ply: m.ply }); if (m.ply === moves.length) { applyMove(m.uci, false); if (typeof m.cl === 'number' && moves.length > 2) clock[color === 'w' ? 'b' : 'w'] = m.cl; } else if (m.ply > moves.length) pub(topic, { t: 'need', n: moves.length }); }
    if (m.t === 'need' || m.t === 'hello') pub(topic, { t: 'sync', moves });
    if (m.t === 'sync' && m.moves.length > moves.length) { for (let i = moves.length; i < m.moves.length; i++) applyMove(m.moves[i], false); }
    if (m.t === 'ping' && m.n < moves.length) pub(topic, { t: 'sync', moves });
    if (m.t === 'resign') finish(color === 'w' ? '1-0' : '0-1', 'Соперник сдался');
    if (m.t === 'flag') { const left = clock[color] - (ch.turn() === color ? Date.now() - clock.last : 0); if (left < 1500) finish(color === 'w' ? '0-1' : '1-0', 'Время вышло'); }
    if (m.t === 'draw?') { if (drawOffered) { pub(topic, { t: 'draw!' }); finish('½-½', 'Ничья по соглашению'); } else confirmBox(`${esc(opp.n)} предлагает ничью. Согласен?`, 'Ничья').then(ok => { if (ok && !over) { pub(topic, { t: 'draw!' }); finish('½-½', 'Ничья по соглашению'); } }); }
    if (m.t === 'draw!') finish('½-½', 'Ничья по соглашению');
    if (m.t === 'chat') { toast(`${opp.n}: ${QUICK[m.k] || ''}`); }
    if (m.t === 'rematch') { confirmBox(`${esc(opp.n)} предлагает реванш`, 'Играть').then(ok => { if (ok) { pub(topic, { t: 'rematch!', gid: m.gid }); startOnline({ gid: m.gid, color: color === 'w' ? 'b' : 'w', opp, tc }); } }); }
    if (m.t === 'rematch!' && current && current.rematch === m.gid) startOnline({ gid: m.gid, color: color === 'w' ? 'b' : 'w', opp, tc });
  });
  pub(topic, { t: 'hello' });
  root.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { sfx.tap(); pub(topic, { t: 'chat', k: +x.dataset.q }); toast('Отправлено: ' + QUICK[+x.dataset.q]); });
  root.querySelectorAll('[data-a]').forEach(x => x.onclick = async () => {
    const a = x.dataset.a; sfx.tap();
    if (a === 'flip') b.flip();
    if (a === 'draw' && !over) { if (moves.length < 2) return toast('Ничью можно предложить после первых ходов'); drawOffered = true; pub(topic, { t: 'draw?' }); toast('Предложение ничьей отправлено'); }
    if (a === 'resign' && !over) { if (await confirmBox('Сдаться?', 'Сдаться')) { pub(topic, { t: 'resign' }); finish(color === 'w' ? '0-1' : '1-0', 'Ты сдался'); } }
  });

  function finish(result, why) {
    if (over) return; over = true; b.enabled = false; drawClocks();
    const win = (result === '1-0' && color === 'w') || (result === '0-1' && color === 'b'); const draw = result === '½-½';
    const s = S(); const R = onlineRating(), Ro = opp.r || R; const exp = 1 / (1 + 10 ** ((Ro - R) / 400));
    const K = (s.stats.onlineGames || 0) < 10 ? 40 : 24; const delta = moves.length < 2 ? 0 : Math.round(K * ((win ? 1 : draw ? .5 : 0) - exp));
    s.onlineRating = R + delta; s.stats.onlineGames = (s.stats.onlineGames || 0) + (moves.length >= 2 ? 1 : 0); if (win) s.stats.onlineWins = (s.stats.onlineWins || 0) + 1;
    if (moves.length >= 2) { store.addXP(win ? 20 : 10); s.gems += win ? 10 : 3; }
    const white = color === 'w' ? myName : opp.n, black = color === 'w' ? opp.n : myName;
    if (moves.length) saveGame(moves, color, white, black, result, 'online');
    store.save();
    if (win) { confetti(90); sfx.complete && sfx.complete(); } else if (!draw) sfx.wrong && sfx.wrong();
    say(win ? 'proud' : draw ? 'happy' : 'sad', `${why}. ${win ? 'Победа!' : draw ? 'Ничья.' : 'Поражение — разбери партию, и в следующий раз получится!'} Рейтинг: ${R} → <b>${s.onlineRating}</b> (${delta >= 0 ? '+' : ''}${delta}).`);
    const m = modal(`<div style="text-align:center">${mascotSVG(win ? 'proud' : draw ? 'happy' : 'sad', { size: 100 })}</div><h2 style="text-align:center">${win ? 'Победа!' : draw ? 'Ничья' : 'Поражение'}</h2><p class="muted" style="text-align:center;margin:0">${why} · ${result}<br>Рейтинг онлайн: ${R} → <b>${s.onlineRating}</b> (${delta >= 0 ? '+' : ''}${delta})</p>
      <button class="btn wide" data-an>${icon('analysis', 22)} Анализ партии</button><div class="row"><button class="btn ghost" style="flex:1" data-re>Реванш</button><button class="btn gray" style="flex:1" data-new>Новый соперник</button></div><button class="btn gray wide" data-close>Закрыть</button>`);
    $('[data-an]', m.el).onclick = () => { m.close(); openAnalysis({ moves, me: color, white, black, title: 'Онлайн-партия' }); };
    $('[data-re]', m.el).onclick = () => { m.close(); const g2 = rid(); if (current) current.rematch = g2; pub(topic, { t: 'rematch', gid: g2 }); toast('Предложение реванша отправлено'); };
    $('[data-new]', m.el).onclick = () => { m.close(); destroy(); goRef ? goRef('online') : null; };
  }
  const offRe = onConnect(() => pub(topic, { t: 'hello' })); // после переподключения — синхронизация ходов
  function destroy() { clearInterval(tick); clearInterval(ping); clearInterval(resend); offRe(); off(); if (current === api) current = null; }
  const api = { destroy, rematch: null, gid }; current = api;
  sync(); drawClocks();
  return api;
}

// Системное уведомление (если разрешено). На телефоне в приложении — через плагин Capacitor.
export async function notify(title, body) {
  try {
    const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (LN) { await LN.schedule({ notifications: [{ id: Date.now() % 2e9, title, body }] }); return; }
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg && reg.showNotification) reg.showNotification(title, { body, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/icon-192.png', tag: 'hod' });
    else new Notification(title, { body, icon: 'assets/icons/icon-192.png' });
  } catch {}
}
export async function askNotify() {
  try {
    const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (LN) { const r = await LN.requestPermissions(); return r.display === 'granted'; }
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    return (await Notification.requestPermission()) === 'granted';
  } catch { return false; }
}
