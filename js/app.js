import { COURSE, COLORS, flatNodes } from './course.js';
import { PUZZLES, PUZZLE_BY_ID } from './puzzles.js';
import { mascotSVG, HOP_OUTFITS, hopOutfit, setHopOutfit, HOP_COLORS, hopColor, setHopColor } from './mascot.js';
import { icon, LOGO } from './icons.js';
import { sfx, setSound, unlockAudio } from './sound.js';
import { el, $, $$, toast, modal, confirmBox, confetti, sleep } from './ui.js';
import { openLesson } from './lesson.js';
import { renderPlay } from './play.js';
import { runOnboarding } from './onboarding.js';
import * as store from './store.js';
import { avatarSVG, AV_OPTS, AV_DEFAULT, AV_LOCKED } from './avatar.js';
import { renderFriends, handleHash, openCorr } from './friends.js';
import { renderOnline, autoConnect, onlineRating } from './online.js';
import { checkAchievements, achievementsHTML } from './achievements.js';
import { renderEndgames, openTraps } from './endgames.js';
import { startSocial, weeklyQuestsHTML, bindWeeklyQuests, setReminder, syncUp, syncDown, setSyncCred, rememberCred, forgetCred, syncNow } from './social.js';
import { openAnalysis } from './analysis.js';
import { openChat, pickLine, greeting } from './hop.js';
import { BOARD_PREFS, BOARD_PIECES, PIECE_SETS } from './board.js';
import { COACHES } from './coaches.js';
import { PUSH_SERVER } from './config.js';
import { renderLinked, trainMine, openPgnImport } from './linked.js';
import { renderRace, handleRaceHash } from './race.js';
import { showWelcome, showLogin, showRegister } from './auth.js';
import { setVoiceCfg, voices, speak, ttsAvailable } from './voice.js';

const S = () => store.state();
const NODES = flatNodes();
const TABS = [
  { id: 'home', label: 'Главная', ic: 'home' },
  { id: 'practice', label: 'Укрепить', ic: 'practice' },
  { id: 'play', label: 'Игра', ic: 'play' },
  { id: 'friends', label: 'Друзья', ic: 'friends' },
  { id: 'shop', label: 'Магазин', ic: 'shop' },
  { id: 'profile', label: 'Профиль', ic: 'profile' },
];
let tab = 'home';

// ---------- прогресс по узлам ----------
const isDone = (n) => n.kind === 'chest' ? !!S().chests[n.id] : !!S().done[n.id];
export function nodeStates() {
  let open = true; const st = {}; let current = null;
  for (const n of NODES) {
    const done = isDone(n);
    if (n.kind === 'chest') { st[n.id] = done ? 'done' : open ? 'open' : 'locked'; continue; }
    if (done) { st[n.id] = 'done'; continue; }
    if (open) { st[n.id] = 'current'; current = current || n.id; open = false; } else st[n.id] = 'locked';
  }
  return { st, current };
}
// Темы доски: [ключ, название, светлая, тёмная, цена]
export const BOARD_THEMES = [['brown', 'Классика', '#f0d9b5', '#b58863', 0], ['green', 'Зелёная', '#eeeed2', '#769656', 150], ['blue', 'Синяя', '#dee3e6', '#8ca2ad', 150], ['purple', 'Фиолетовая', '#e8dff2', '#9f84bd', 200], ['coral', 'Коралловая', '#f6e2cf', '#d07f6b', 200],
  ['ice', 'Лёд', '#eaf6fb', '#7fb3cf', 180], ['wood', 'Орех', '#e8c99b', '#8b5a2b', 220], ['marble', 'Мрамор', '#f2f2ee', '#a3a39a', 220], ['ocean', 'Океан', '#d4ecf3', '#3f7f9e', 250], ['cherry', 'Вишня', '#f6dada', '#b45163', 250],
  ['mint', 'Мята', '#e6f7ee', '#5fae8a', 180], ['sand', 'Пустыня', '#f5e6c4', '#c49a5a', 180], ['night', 'Ночь', '#9aa3b5', '#3d4659', 300], ['candy', 'Конфета', '#ffe1f0', '#e07ab4', 260], ['olive', 'Олива', '#ecefd2', '#8a9440', 200],
  ['slate', 'Сланец', '#d9dde3', '#5c6675', 240], ['gold', 'Золото', '#fff3c4', '#d4a017', 400], ['tournament', 'Турнир', '#ebecd0', '#779556', 160], ['lavender', 'Лаванда', '#efe9ff', '#8e7cc3', 220], ['emerald', 'Изумруд', '#d8f3dc', '#2d6a4f', 320]];
export function applyTheme() {
  const st = S().settings, h = document.documentElement.classList;
  h.toggle('dark', !!st.dark); h.toggle('no-coords', !st.coords); h.toggle('no-dots', !st.dots); h.toggle('no-motion', !st.motion);
  h.toggle('fast', st.speed === 'fast'); h.toggle('slow', st.speed === 'slow');
  const bt = BOARD_THEMES.find(x => x[0] === st.board) || BOARD_THEMES[0]; document.documentElement.style.setProperty('--sq-l', bt[2]); document.documentElement.style.setProperty('--sq-d', bt[3]);
  setSound(st.sound); BOARD_PREFS.autoQueen = !!st.autoQueen; BOARD_PIECES.set = PIECE_SETS.some(x => x[0] === st.pieces) ? st.pieces : 'cburnett'; window.__hodHaptics = st.haptics !== false;
  setVoiceCfg({ on: !!st.voice, voice: st.voiceName, rate: +st.voiceRate || 1 });
}

// ---------- каркас ----------
function shell() {
  const app = $('#app');
  app.innerHTML = `
    <nav class="sidebar">
      <div class="logo">${LOGO}<span class="word">ХОД</span></div>
      ${TABS.map(t => `<button data-tab="${t.id}">${icon(t.ic, 32)}<span class="lbl">${t.label}</span></button>`).join('')}
      ${installLink() ? `<a class="side-dl" href="download/" target="_blank" rel="noopener" title="Скачать приложение"><span class="ni">📲</span><span class="lbl">Скачать</span></a>` : ''}
    </nav>
    <div class="main">
      <div class="center">
        <header class="topbar mobile-only"></header>
        <div class="scroll" id="view"></div>
        <nav class="bottomnav">${TABS.map(t => `<button data-tab="${t.id}" aria-label="${t.label}"><span class="ni">${icon(t.ic, 30)}</span></button>`).join('')}</nav>
      </div>
      <aside class="right-col"></aside>
    </div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { sfx.tap(); go(b.dataset.tab); });
}
function statsHTML() {
  const s = S(), k = store.streak();
  return `<button class="stat" data-go="profile" title="Профиль">${avatarSVG(s.avatar, 34)}</button>
    <button class="stat elo" data-go="rating" title="Рейтинг в задачах">${icon('rating', 24)}${s.puzzleRating}</button>
    <button class="stat streak ${k ? '' : 'off'}" data-go="streak" title="Ударный режим">${icon(k ? 'flame' : 'flameOff', 24)}${k}</button>
    <button class="stat gems" data-go="gems" title="Кристаллы">${icon('gem', 24)}${s.gems}</button>
    <button class="stat reload" data-go="reload" title="Обновить страницу" aria-label="Обновить"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
}
function bindStats(root) {
  root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go; sfx.tap();
    if (g === 'streak') showStreak();
    else if (g === 'gems') modal(`<div style="text-align:center">${icon('gem', 64)}</div><h2 style="text-align:center">${S().gems} кристаллов</h2><p class="muted" style="text-align:center">Кристаллы дают сундуки на пути и идеальные уроки. Всё в ХОД бесплатно — кристаллы просто для радости 💎</p><button class="btn wide" data-close>Понятно</button>`);
    else if (g === 'rating') modal(`<h2>Рейтинг: ${S().puzzleRating}</h2><div class="bar green"><i style="width:${Math.min(100, S().puzzleRating / 25)}%"></i></div><p class="muted">Рейтинг растёт, когда ты решаешь задачи без ошибок, и снижается при ошибках. По нему ХОД подбирает задачи нужной сложности.</p><p class="muted">Рейтинг в партиях с ботом: <b>${S().rating}</b></p><button class="btn wide" data-close>Понятно</button>`);
    else if (g === 'profile') go('profile');
    else if (g === 'reload') { b.classList.add('spin'); hardReload(); }
    else go('home');
  });
}
function renderChrome() {
  const tb = $('.topbar'); tb.innerHTML = statsHTML(); bindStats(tb);
  $$('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const rc = $('.right-col'); rc.innerHTML = rightCol(); bindStats(rc);
  rc.querySelector('[data-review]')?.addEventListener('click', () => go('practice'));
  bindClaim(rc);
}
function quests() {
  const s = S(), d = s.daily && s.daily.date === store.dayKey() ? s.daily : { lessons: 0, puzzles: 0 };
  return [
    { t: `Набери ${s.goal} опыта`, v: store.todayXP(), max: s.goal, ic: 'bolt' },
    { t: 'Пройди 2 урока', v: d.lessons, max: 2, ic: 'starGold' },
    { t: 'Реши 5 задач', v: d.puzzles, max: 5, ic: 'puzzle' },
  ];
}
const LEVEL = (xp) => { let l = 1, need = 60, acc = 0; while (xp >= acc + need) { acc += need; l++; need = Math.round(need * 1.25); } return { l, cur: xp - acc, need }; };
const MONTHS_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
function monthCard() { const d = new Date(); const pre = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; const days = Object.keys(S().days).filter(k => k.startsWith(pre)).length; const goal = 20;
  return `<div class="side-card" style="background:linear-gradient(135deg,#ce82ff22,#1cb0f622)"><h3>Испытание ${MONTHS_G[d.getMonth()]}</h3><div class="row">${icon('medal', 44).replace('currentColor', '#ce82ff')}<div style="flex:1"><div style="margin-bottom:6px">Занимайся ${goal} дней в этом месяце</div><div class="bar"><i style="width:${Math.min(100, days / goal * 100)}%;background:var(--purple)"></i></div></div><span class="muted">${days}/${goal}</span></div></div>`; }
export function questsCard() {
  const qs = quests(); const all = qs.every(q => q.v >= q.max); const s = S(); const claimed = s.daily && s.daily.date === store.dayKey() && s.daily.claimed;
  return `<div class="side-card"><h3>Задания на день</h3>${qs.map(q => `<div class="quest">${icon(q.ic, 34)}<div style="flex:1"><div style="margin-bottom:6px">${q.t}</div><div class="bar"><i style="width:${Math.min(100, q.v / q.max * 100)}%"></i></div></div><span class="muted">${Math.min(q.v, q.max)}/${q.max}</span></div>`).join('')}
    ${all && !claimed ? `<button class="btn wide" data-claim style="margin-top:8px">${icon('chest', 28)} Забрать награду</button>` : claimed ? '<p class="muted" style="margin:8px 0 0;text-align:center">Награда получена — до завтра!</p>' : '<p class="muted" style="margin:8px 0 0;font-size:13px">Выполни все задания — получишь сундук с кристаллами.</p>'}</div>`;
}
export function bindClaim(root) {
  root.querySelector('[data-claim]')?.addEventListener('click', () => { const s = S(); if (!s.daily || s.daily.date !== store.dayKey()) return; s.daily.claimed = true; const g = 30; s.gems += g; store.save(); sfx.unlock(); confetti(80); toast(`+${g} кристаллов за задания дня!`); renderChrome(); });
}
function rightCol() {
  const due = store.dueReviews().length;
  return `<div class="stats-row">${statsHTML()}</div>
    ${store.boostOn() ? `<div class="boost">⚡ Двойной опыт ещё ${Math.ceil((S().boostUntil - Date.now()) / 60000)} мин</div>` : ''}
    ${questsCard()}
    <div class="side-card wq-side">${weeklyQuestsHTML()}</div>
    ${monthCard()}
    <div class="side-card"><h3>Укрепить</h3><div class="row">${mascotSVG(due ? 'think' : 'happy', { size: 70 })}<p class="muted" style="margin:0">${due ? `${due} ${plural(due, 'задание ждёт', 'задания ждут', 'заданий ждут')} повторения` : 'Ошибки из уроков появятся здесь для повторения.'}</p></div><button class="btn blue wide" style="margin-top:12px" data-review>Тренироваться</button></div>
    ${installCard()}
    <p class="muted" style="font-size:12px;text-align:center">ХОД — бесплатно и без подписок</p>`;
}
function installLink() { try { return !(window.Capacitor || matchMedia('(display-mode: standalone)').matches); } catch { return true; } }
function installBanner() {
  if (!installLink()) return '';
  return `<a class="side-card dl-card dl-mobile" href="download/" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:inherit;margin-bottom:14px"><div class="row"><span style="font-size:30px">📲</span><div style="flex:1"><b>Скачать приложение</b><div class="muted" style="font-size:13px">Android, Windows, iPhone — с видео-инструкцией</div></div><span style="font-size:22px">›</span></div></a>`;
}
function installCard() {
  if (!installLink()) return '';
  return `<a class="side-card dl-card" href="download/" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:inherit"><div class="row"><span style="font-size:30px">📲</span><div style="flex:1"><b>Скачать приложение</b><div class="muted" style="font-size:13px">Для Android и Windows — с видео-инструкцией</div></div></div></a>`;
}
export const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
export function go(t) {
  tab = t; const v = $('#view'); v.scrollTop = 0; v.innerHTML = '';
  $('.to-current')?.remove();
  ({ home: renderHome, practice: renderPractice, play: () => renderPlay(v, { onRated: () => renderChrome(), go }), online: () => renderOnline(v, { go }), endgames: () => renderEndgames(v, { go }), friends: () => renderFriends(v, { go }), shop: renderShop, profile: renderProfile }[t] || renderHome)(v);
  renderChrome();
}

// ---------- Главная: путь ----------
const OFFS = [0, 46, 74, 46, 0, -46, -74, -46];
function lessonIcon(l) {
  const ts = l.steps.map(s => s.t);
  if (ts.includes('line')) return 'dumbbell';
  if (ts.includes('opening')) return 'knight';
  if (ts.includes('play')) return 'crown';
  if (ts.includes('stars')) return 'star';
  return 'book';
}
function renderHome(v) {
  const { st, current } = nodeStates();
  const wrap = el('<div class="path-wrap"></div>'); v.appendChild(wrap);
  let gi = 0, unitNo = 0;
  COURSE.forEach((m, mi) => m.units.forEach((u, ui) => {
    unitNo++;
    const [c, cd] = COLORS[m.color];
    const unitNodes = NODES.filter(n => n.unit === u);
    const unitEl = el(`<section class="unit" style="--c:${c};--cd:${cd}"></section>`);
    if (gi > 0) unitEl.appendChild(el(`<div class="divider">${u.title}</div>`));
    unitEl.appendChild(el(`<div class="unit-banner"><div class="unit-head" style="--c:${c};--cd:${cd}"><div><div class="k">Модуль ${mi + 1}, раздел ${ui + 1}</div><div class="t">${u.title}</div></div><button class="guide" data-guide>${icon('book', 22)}<span>Справка</span></button></div></div>`));
    $('[data-guide]', unitEl).onclick = () => { sfx.tap(); modal(`<div class="row">${mascotSVG(u.mascot || 'happy', { size: 80 })}<h2 style="font-size:22px">${u.title}</h2></div>${u.guide.map(g => `<div class="card" style="padding:12px 14px">${g}</div>`).join('')}<button class="btn wide" data-close>Понятно</button>`); };
    const nodesEl = el('<div class="nodes"></div>');
    const firstLocked = unitNodes[0] && st[unitNodes[0].id] === 'locked';
    unitNodes.forEach((n, k) => {
      const off = OFFS[gi % OFFS.length]; gi++;
      const state = st[n.id];
      const row = el(`<div class="node-row"></div>`);
      const isJump = k === 0 && firstLocked;
      let inner;
      if (n.kind === 'chest') inner = icon(state === 'done' ? 'chestOpen' : 'chest');
      else if (n.kind === 'trophy') inner = (S().legend || {})[u.id] ? icon('trophy').replace('#a568cc', '#ffc800').replace('<svg ', '<svg style="filter:drop-shadow(0 0 8px #ffc800)" ') : icon('trophy');
      else if (isJump) inner = icon('ff');
      else inner = icon(state === 'done' ? 'check' : lessonIcon(n.lesson));
      const cls = n.kind === 'lesson' ? '' : n.kind;
      const node = el(`<button class="node ${cls} ${state === 'locked' && !isJump ? 'locked' : ''} ${state}" style="transform:translateX(${off}px);${state !== 'locked' || isJump ? `--c:${c};--cd:${cd}` : ''}" data-id="${n.id}">${inner}</button>`);
      if (state === 'current') {
        node.insertAdjacentHTML('afterbegin', `<svg class="node-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" stroke="var(--line)"/><circle cx="50" cy="50" r="44" stroke="${c}" stroke-dasharray="${2 * Math.PI * 44}" stroke-dashoffset="${2 * Math.PI * 44 * (1 - unitProgress(u))}" transform="rotate(-90 50 50)" stroke-linecap="round"/></svg>`);
        node.insertAdjacentHTML('beforeend', `<div class="start-bubble">${S().stats.lessons ? 'Начать' : 'Начни здесь'}</div>`);
      }
      if (isJump) node.insertAdjacentHTML('beforeend', `<div class="start-bubble jump-bubble">Перейти сюда?</div>`);
      node.onclick = (e) => { e.stopPropagation(); sfx.tap(); showPop(node, n, state, isJump, c); };
      row.appendChild(node); nodesEl.appendChild(row);
      // персонаж рядом с путём
      if (k === 1) {
        const side = off >= 0 ? -1 : 1;
        const art = el(`<div class="path-art" style="top:${k * 104 - 10}px;left:clamp(-10px, calc(50% + ${side * 150}px - 65px), calc(100% - 120px))">${mascotSVG(u.mascot || 'happy', { size: 130 })}</div>`);
        if (state === 'locked') art.style.filter = 'grayscale(1) opacity(.5)';
        art.title = 'Поговорить с Хопом'; art.onclick = (e) => { e.stopPropagation(); sfx.tap(); openChat({ onGo: go }); };
        nodesEl.appendChild(art);
      }
    });
    unitEl.appendChild(nodesEl); wrap.appendChild(unitEl);
  }));
  wrap.appendChild(el(`<div style="text-align:center;padding:30px 0 10px;color:var(--text3)">${mascotSVG('proud', { size: 110 })}<p>Ты дошёл до конца пути — тренируйся в «Укрепить» и играй онлайн!</p></div>`));
  const hi = el(`<button class="card row" style="width:100%;text-align:left;margin-bottom:14px;gap:12px">${mascotSVG('wave', { size: 64 })}<div style="flex:1"><b>${greeting()}</b><div class="muted" style="font-size:14px">Нажми, чтобы поговорить с Хопом</div></div>${icon('chat')}</button>`);
  hi.onclick = () => { sfx.tap(); openChat({ onGo: go }); }; wrap.prepend(hi);
  if (matchMedia('(max-width:1099px)').matches && installLink()) hi.insertAdjacentHTML('afterend', installBanner());
  document.addEventListener('click', hidePop, { once: true });
  // кнопка «к текущему уроку»
  const btn = el(`<button class="to-current off" aria-label="К текущему уроку">${icon('down')}</button>`);
  document.body.appendChild(btn);
  const cur = current && v.querySelector(`[data-id="${current}"]`);
  const upd = () => { if (tab !== 'home' || !cur) { btn.classList.add('off'); return; } const r = cur.getBoundingClientRect(), vr = v.getBoundingClientRect(); const vis = r.top > vr.top + 60 && r.bottom < vr.bottom; btn.classList.toggle('off', vis); btn.innerHTML = icon(r.top < vr.top ? 'up' : 'down'); };
  v.onscroll = () => { upd(); hidePop(); };
  btn.onclick = () => cur && cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (cur) requestAnimationFrame(() => { cur.scrollIntoView({ block: 'center' }); upd(); });
}
function unitProgress(u) { const ls = u.lessons; return ls.filter(l => S().done[l.id]).length / ls.length; }
let popEl = null;
function hidePop() { if (popEl) { popEl.remove(); popEl = null; } }
function showPop(node, n, state, isJump, c) {
  const was = popEl && popEl.dataset.id === n.id; hidePop(); if (was) return;
  const u = n.unit; let title, text, btn, locked = state === 'locked' && !isJump;
  if (isJump) { title = `Перейти к разделу «${u.title}»?`; text = 'Пройди короткий тест — и все разделы до этого откроются.'; btn = 'Пройти тест'; }
  else if (n.kind === 'chest') { title = 'Сундук'; text = state === 'done' ? 'Уже открыт.' : locked ? 'Пройди уроки выше, чтобы открыть.' : 'Внутри кристаллы!'; btn = state === 'done' ? 'Открыт' : 'Открыть'; }
  else if (n.kind === 'trophy') { const leg = (S().legend || {})[u.id]; title = state === 'done' ? (leg ? '👑 Легенда раздела' : 'Легендарный уровень') : `Итоговое испытание`; text = locked ? 'Пройди все уроки раздела, чтобы открыть.' : state === 'done' ? (leg ? 'Ты прошёл раздел на легендарном уровне!' : '15 заданий без подсказок, нужно 90% точности. Награда: 30 💎') : 'Повтори весь раздел и получи кубок.'; btn = state === 'done' ? (leg ? 'Повторить легенду' : 'Стать легендой') : `Начать +20 опыта`; }
  else { const idx = u.lessons.indexOf(n.lesson); title = n.lesson.title; text = locked ? 'Пройди все уроки выше, чтобы открыть этот.' : `Урок ${idx + 1} из ${u.lessons.length}`; btn = state === 'done' ? 'Повторить +5 опыта' : 'Начать +10 опыта'; }
  popEl = el(`<div class="pop ${locked ? 'locked' : ''}" data-id="${n.id}" style="--c:${c};--cc:${c}"><h3>${title}</h3><p>${text}</p><button class="btn" ${locked || (n.kind === 'chest' && state === 'done') ? 'disabled' : ''}>${locked ? 'Закрыто' : btn}</button></div>`);
  popEl.onclick = (e) => e.stopPropagation();
  node.parentElement.appendChild(popEl); requestAnimationFrame(() => popEl && popEl.classList.add('show'));
  $('.btn', popEl).onclick = () => { hidePop(); if (isJump) return startPlacement(n); if (n.kind === 'chest') return openChest(n); startNode(n); };
  setTimeout(() => document.addEventListener('click', hidePop, { once: true }), 0);
}
function bumpDaily(k) { const s = S(); if (!s.daily || s.daily.date !== store.dayKey()) s.daily = { date: store.dayKey(), lessons: 0, puzzles: 0 }; s.daily[k]++; store.save(); }
function afterLesson(res, prevStreak) {
  bumpDaily('lessons');
  const k = store.streak();
  if (k > prevStreak) showStreakUp(k); else go('home');
}
function startNode(n) {
  const prevStreak = store.streak(); unlockAudio();
  if (n.kind === 'trophy' && S().done[n.id]) {
    const steps = unitTasks(n.unit, 15);
    return openLesson({ title: 'Легендарный уровень', steps, mode: 'legend', onDone: (r) => { if (r.acc >= 90) { const s = S(); s.legend = s.legend || {}; if (!s.legend[n.unit.id]) { s.gems += 30; toast('👑 Легенда! +30 💎'); } s.legend[n.unit.id] = true; store.save(); } else toast('Нужно 90% — попробуй ещё раз!'); afterLesson(r, prevStreak); } });
  }
  if (n.kind === 'trophy') {
    const steps = unitTasks(n.unit, 10);
    return openLesson({ title: n.unit.title, steps, lessonId: n.id, onDone: (r) => { if (r.acc < 60) { delete S().done[n.id]; store.save(); toast('Нужно 60% правильных ответов — попробуй ещё раз!'); } afterLesson(r, prevStreak); } });
  }
  openLesson({ title: n.lesson.title, steps: n.lesson.steps, lessonId: n.id, onDone: (r) => afterLesson(r, prevStreak) });
}
function unitTasks(u, k) {
  const all = u.lessons.flatMap(l => l.steps.filter(s => s.t !== 'say' && s.t !== 'play'));
  return shuffle(all).slice(0, k);
}
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function startPlacement(n) {
  const idx = NODES.indexOf(n); const before = NODES.slice(0, idx);
  const units = [...new Set(before.map(x => x.unit))].slice(-3);
  const steps = shuffle(units.flatMap(u => unitTasks(u, 4))).slice(0, 10);
  openLesson({ title: 'Тест для перехода', steps, mode: 'placement', onDone: (r) => {
    if (r.passed) { before.forEach(x => { if (x.kind === 'chest') S().chests[x.id] = S().chests[x.id] || 'skip'; else if (!S().done[x.id]) S().done[x.id] = { best: 0, times: 0, skipped: true }; }); store.save(); sfx.unlock(); }
    go('home');
  } });
}
function openChest(n) {
  const g = 10 + Math.floor(Math.random() * 16); S().chests[n.id] = true; S().gems += g; store.save();
  sfx.unlock(); confetti(80);
  modal(`<div style="text-align:center;animation:pop .4s">${icon('chestOpen').replace('<svg ', '<svg width="140" height="140" ')}</div><h2 style="text-align:center">+${g} кристаллов!</h2><button class="btn wide" data-close>Забрать</button>`, { onClose: () => go('home') });
}

// ---------- Укрепить ----------
function practiceSteps(kind) {
  const s = S(); const R = s.puzzleRating;
  const near = (list, n) => shuffle(list.filter(p => Math.abs(p.r - R) < 250).concat(shuffle(list).slice(0, n))).slice(0, n);
  if (kind === 'review') {
    const due = store.dueReviews();
    const steps = due.map(id => id.startsWith('p:') ? (PUZZLE_BY_ID[id.slice(2)] || (S().myPuzzles || []).some(x => x.id === id.slice(2)) ? { t: 'line', pid: id.slice(2) } : null) : stepByRef(id.slice(2))).filter(Boolean);
    const fill = Array.from({ length: 10 - Math.min(10, steps.length) }, () => ({ t: 'line', pool: { lo: R - 250, hi: R + 250 } }));
    return shuffle(steps).slice(0, 10).concat(fill).slice(0, 10);
  }
  const map = { motifs: ['ladder', 'qmate', 'disc'], mate1: ['mate1', 'ladder', 'qmate'], mate2: ['mate2'], tactics: ['hanging', 'capture', 'fork', 'check', 'tactic'], mix: null };
  return Array.from({ length: 10 }, () => ({ t: 'line', pool: { th: map[kind] || null, lo: R - 250, hi: R + 250 } }));
}
function stepByRef(ref) {
  const [lid, i] = ref.split('#'); const n = NODES.find(x => x.id === lid && x.lesson); return n && n.lesson.steps[+i] ? { ...n.lesson.steps[+i], learn: n.id } : null;
}
// Тема задачи → урок курса, где её объясняют
const THEME_UNIT = { mate1: 'u-mate1', mate2: 'u-mate2', hanging: 'u-hanging', capture: 'u-value', fork: 'u-fork', check: 'u-check', tactic: 'u-best', ladder: 'u-motifs', qmate: 'u-mates', disc: 'u-discovered', pin: 'u-pin', skewer: 'u-skewer' };
function learnFor(st, pz) {
  let n = st && st.learn ? NODES.find(x => x.id === st.learn) : null;
  if (!n && pz) { const uid = THEME_UNIT[pz.theme]; n = uid && NODES.find(x => x.unit.id === uid && x.lesson); }
  if (!n || !n.lesson) return null;
  return { title: n.lesson.title || n.unit.title, go: () => { const prev = store.streak(); openLesson({ title: n.lesson.title, steps: n.lesson.steps, lessonId: n.id, onDone: (r) => afterLesson(r, prev) }); } };
}
function renderPractice(v) {
  const due = store.dueReviews().length;
  const p = el(`<div class="page">
    <div class="row" style="justify-content:space-between"><h2>Укрепить</h2></div>
    <div class="tile big" style="--c:var(--blue);--cd:var(--blue-d)" data-k="review">
      <div class="ti">${icon('practice', 34).replace(/#1cb0f6|#1899d6/g, '#fff')}</div>
      <div style="flex:1"><b>Режим повторения</b><br><span>${due ? `${due} ${plural(due, 'задание', 'задания', 'заданий')} на повторение + задачи по твоему рейтингу` : 'Задачи по твоему рейтингу. Ошибки из уроков будут возвращаться сюда.'}</span></div>
    </div>
    ${(S().myPuzzles || []).length ? `<button class="tile big" style="--c:var(--red);--cd:var(--red-d)" data-x="mine"><div class="ti">${icon('target', 30).replace('currentColor', '#fff')}</div><div><b>Тренировать мои ошибки</b><br><span>${S().myPuzzles.length} позиций из твоих партий</span></div></button>` : ''}
    <button class="tile big" style="--c:var(--green);--cd:var(--green-d)" data-x="openlab"><div class="ti">📖</div><div style="flex:1"><b>Дебюты и гамбиты</b><br><span>Любой из ~3900 дебютов: смотри, учи по памяти, повторяй${(S().openRep || []).length ? ` · в репертуаре: ${S().openRep.length}` : ''}</span></div></button>
    <button class="tile big" style="--c:var(--purple);--cd:var(--purple-d)" data-x="race"><div class="ti">${icon('bolt', 30)}</div><div><b>Гонка задач</b><br><span>Реши как можно больше за 3 минуты — и вызови друга</span></div></button>
    <div class="tiles">
      <button class="tile" style="--c:var(--blue);--cd:var(--blue-d)" data-x="endgames"><div class="ti">♔</div><b>Эндшпили</b><span>Мат ладьёй, Лусена, квадрат</span></button>
      <button class="tile" style="--c:var(--red);--cd:var(--red-d)" data-x="traps"><div class="ti">🪤</div><b>Ловушки</b><span>Дебютные ловушки по памяти</span></button>
      <button class="tile" style="--c:var(--purple);--cd:var(--purple-d)" data-k="motifs"><div class="ti">♖</div><b>Мотивы</b><span>Лесенка, мат ферзём, вскрытый шах</span></button>
      <button class="tile" style="--c:var(--green);--cd:var(--green-d)" data-k="mate1"><div class="ti">${icon('crown', 30).replace('currentColor', '#fff')}</div><b>Мат в 1</b><span>Найди матующий ход</span></button>
      <button class="tile" style="--c:var(--purple);--cd:var(--purple-d)" data-k="mate2"><div class="ti">${icon('crown', 30).replace('currentColor', '#fff')}</div><b>Мат в 2</b><span>Комбинации посложнее</span></button>
      <button class="tile" style="--c:var(--orange);--cd:var(--orange-d)" data-k="tactics"><div class="ti">${icon('knight', 30).replace('currentColor', '#fff')}</div><b>Тактика</b><span>Вилки, висячие фигуры</span></button>
      <button class="tile" style="--c:var(--pink);--cd:var(--pink-d)" data-k="mix"><div class="ti">${icon('star', 30).replace('currentColor', '#fff')}</div><b>Микс</b><span>Всё вперемешку</span></button>
    </div>
    <div class="mobile-quests">${installBanner()}${questsCard()}${weeklyQuestsHTML()}${monthCard()}</div>
    <div class="card row">${mascotSVG('think', { size: 90 })}<div><b>Твой рейтинг в задачах: ${S().puzzleRating}</b><p class="muted" style="margin:6px 0 0">Задачи подбираются под этот рейтинг. Решено: ${S().stats.puzzles}, верно: ${S().stats.correct}.</p></div></div>
  </div>`);
  v.appendChild(p); bindClaim(p); bindWeeklyQuests(p, () => go('practice'));
  p.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { sfx.tap(); const x = b.dataset.x; if (x === 'mine') return trainMine(); if (x === 'traps') return openTraps(go); if (x === 'endgames') return go('endgames'); v.innerHTML = ''; if (x === 'openlab') return import('./openlab.js').then(m => m.renderOpenLab(v, { back: () => go('practice') })); if (x === 'linked') renderLinked(v, { back: () => go('practice') }); else renderRace(v, { back: () => go('practice') }); });
  p.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    sfx.tap(); unlockAudio(); const k = b.dataset.k; const prev = store.streak();
    const titles = { motifs: 'Мотивы', review: 'Укрепить', mate1: 'Мат в 1', mate2: 'Мат в 2', tactics: 'Тактика', mix: 'Микс' };
    const steps = practiceSteps(k);
    if (k === 'review') steps.unshift({ t: 'say', mood: 'think', text: 'Это режим повторения: задания с ошибками возвращаются, пока ты их не закрепишь. Не спеши и думай!' });
    openLesson({ title: titles[k], steps, mode: 'review', learnFor, onDone: () => { const n = steps.filter(s => s.t === 'line').length; for (let i = 0; i < n; i++) bumpDaily('puzzles'); const k2 = store.streak(); if (k2 > prev) showStreakUp(k2); else go('practice'); } });
  });
}

// ---------- Профиль ----------
const MEDALS = [
  { t: 'Первый урок', ok: (s) => s.stats.lessons >= 1, c: '#58cc02', e: 'pawn' },
  { t: '10 уроков', ok: (s) => s.stats.lessons >= 10, c: '#1cb0f6', e: 'ten' },
  { t: 'Без ошибок', ok: (s) => s.stats.perfect >= 1, c: '#ffc800', e: 'star' },
  { t: '50 задач', ok: (s) => s.stats.puzzles >= 50, c: '#ce82ff', e: 'target' },
  { t: 'Победа над ботом', ok: (s) => s.stats.wins >= 1, c: '#ff9600', e: 'crown' },
  { t: 'Неделя в ударе', ok: () => store.streak() >= 7, c: '#ff4b4b', e: 'flame' },
];
// Детальная медаль: лента, металлический ободок, выпуклый диск, эмблема
function medalSVG(m, locked) {
  const c = locked ? '#b7bec5' : m.c, id = 'md' + Math.random().toString(36).slice(2, 7);
  const E = {
    pawn: '<circle cx="50" cy="46" r="7"/><path d="M43 66 Q45 55 50 53 Q55 55 57 66Z"/><rect x="40" y="66" width="20" height="6" rx="3"/>',
    ten: '<text x="50" y="66" text-anchor="middle" font-size="26" font-weight="900" font-family="Nunito,system-ui,sans-serif">10</text>',
    star: '<path d="M50 40l5.3 10.8 11.9 1.7-8.6 8.4 2 11.8L50 67.1l-10.6 5.6 2-11.8-8.6-8.4 11.9-1.7z"/>',
    target: '<circle cx="50" cy="57" r="14" fill="none" stroke="#fff" stroke-width="4"/><circle cx="50" cy="57" r="5"/><path d="M50 57 L66 41" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    crown: '<path d="M36 68 L34 46 L43 54 L50 42 L57 54 L66 46 L64 68Z"/>',
    flame: '<path d="M50 40 C 58 50 64 54 62 64 C 61 71 56 74 50 74 C 44 74 38 70 38 63 C 38 56 44 54 46 48 C 48 54 52 56 52 56 C 52 50 50 46 50 40Z"/>',
  }[m.e];
  return `<svg viewBox="0 0 100 110" width="72" height="80" aria-hidden="true"><defs>
    <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="${locked ? '#d5dadf' : '#ffcf3a'}"/><stop offset="1" stop-color="${locked ? '#9aa3ab' : '#d89200'}"/></linearGradient>
    <radialGradient id="${id}d" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="1"/></radialGradient></defs>
    <path d="M30 2 H46 L56 30 H40Z" fill="${locked ? '#c9cfd4' : '#1cb0f6'}"/><path d="M70 2 H54 L44 30 H60Z" fill="${locked ? '#aeb6bd' : '#ff4b4b'}"/>
    <circle cx="50" cy="60" r="38" fill="url(#${id}r)"/><circle cx="50" cy="60" r="38" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
    ${Array.from({ length: 24 }, (_, k) => { const a = k / 24 * Math.PI * 2; return `<circle cx="${50 + Math.cos(a) * 34.5}" cy="${60 + Math.sin(a) * 34.5}" r="1.3" fill="rgba(0,0,0,.18)"/>`; }).join('')}
    <circle cx="50" cy="60" r="29" fill="url(#${id}d)"/><circle cx="50" cy="60" r="29" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="2"/>
    <g fill="#fff" opacity="${locked ? .8 : 1}" style="filter:drop-shadow(0 2px 0 rgba(0,0,0,.18))" transform="translate(0 -1)">${E}</g>
    <path d="M27 46 A28 28 0 0 1 52 31" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/></svg>`;
}
function renderProfile(v) {
  const s = S(); const k = store.streak();
  const lessonsDone = Object.values(s.done).filter(d => !d.skipped).length;
  const sw = (key, label, ic) => `<div class="list-item"><span>${ic}</span><span style="flex:1">${label}</span><button class="switch ${s.settings[key] ? 'on' : ''}" data-set="${key}"></button></div>`;
  const sel = (key, label, ic, opts) => `<div class="list-item"><span>${ic}</span><span style="flex:1">${label}</span><select data-sel="${key}" class="sel">${opts.map(([v2, t]) => `<option value="${v2}" ${String(key === 'goal' ? s.goal : s.settings[key]) === String(v2) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const boards = BOARD_THEMES.map(([k, t]) => [k, t]).filter(([b]) => s.owned.board.includes(b));
  const games = (s.games || []).slice(0, 10);
  const p = el(`<div class="page">
    <div class="profile-head"><div style="position:relative">${avatarSVG(s.avatar, 140)}<button class="btn sm blue" data-a="avatar" style="position:absolute;right:-10px;bottom:0;padding:0 10px">✎</button></div><h1>${s.name || 'Шахматист'}</h1><div style="width:100%;max-width:300px"><div class="row" style="justify-content:space-between"><b>Уровень ${LEVEL(s.xp).l}</b><span class="muted">${LEVEL(s.xp).cur}/${LEVEL(s.xp).need} опыта</span></div><div class="bar"><i style="width:${LEVEL(s.xp).cur / LEVEL(s.xp).need * 100}%"></i></div></div><span class="muted">@${(store.activeAccount() || {}).username || 'гость'} · в ХОД · уровень: ${levelName(s.survey.level)} · друзей: ${(s.friends || []).length}</span></div>
    <button class="btn ghost wide" data-a="avatar">Изменить аватар</button>
    <div class="cap">Обзор</div>
    <div class="stat-grid">
      <div class="stat-box">${icon('flame', 28).replace('currentColor', '#ff9600')}<div><b>${k}</b><span>${plural(k, 'день', 'дня', 'дней')} в ударе</span></div></div>
      <div class="stat-box">${icon('bolt', 28)}<div><b>${s.xp}</b><span>очков опыта</span></div></div>
      <div class="stat-box">${icon('rating', 28)}<div><b>${s.puzzleRating}</b><span>рейтинг задач</span></div></div>
      <div class="stat-box">${icon('play', 28)}<div><b>${s.rating}</b><span>рейтинг в партиях</span></div></div>
      <div class="stat-box">${icon('starGold', 28)}<div><b>${lessonsDone}</b><span>уроков пройдено</span></div></div>
      <div class="stat-box">${icon('snow', 28)}<div><b>${s.freeze}</b><span>заморозок серии</span></div></div>
      <div class="stat-box">⚡<div><b>${onlineRating()}</b><span>рейтинг онлайн</span></div></div>
    </div>
    <div class="cap">Достижения</div>
    ${achievementsHTML()}
    <div class="cap">Медали</div>
    <div class="medals">${MEDALS.map(m => `<div class="medal ${m.ok(s) ? '' : 'locked'}">${medalSVG(m, !m.ok(s))}<span>${m.t}</span></div>`).join('')}</div>
    <div class="cap">Мои партии</div>
    <div class="row" style="gap:10px;margin-bottom:10px"><button class="btn orange" style="flex:1" data-a="linked">${icon('analysis')} Chess.com / Lichess</button><button class="btn gray" style="flex:1" data-a="pgn">📋 Разбор по PGN</button></div>
    ${games.length ? `<div class="card" style="padding:4px 16px">${games.map((g, i) => `<div class="list-item"><div style="flex:1"><b>${g.white} — ${g.black}</b><div class="muted" style="font-size:13px">${g.date} · ${g.result || '…'} · ${Math.ceil(g.moves.length / 2)} ходов</div></div><button class="btn sm blue" data-an="${i}">${icon('analysis')} Анализ</button></div>`).join('')}</div>` : '<p class="muted" style="margin:0">Сыграй с Хопом или с другом — партии появятся здесь, и их можно будет разобрать с движком.</p>'}
    <div class="cap">Настройки</div>
    <div class="card" style="padding:4px 18px">
      ${sw('sound', 'Звуковые эффекты', icon('sound'))}
      ${sw('haptics', 'Вибрация', icon('bolt', 24))}
      ${sw('dark', 'Тёмная тема', icon('moon'))}
      ${sw('motion', 'Анимации', icon('star', 24))}
      ${sel('coach', 'Тренер в разборе партий', '🎓', COACHES.map(c => [c.id, c.name]))}
      ${sw('hopTalk', 'Реплики Хопа в уроках', icon('chat'))}
      ${sw('voice', 'Озвучка Хопа (голос)', icon('sound'))}
      ${sel('voiceName', 'Голос', icon('chat'), [['', 'Автоматически'], ...voices().map(x => [x.name, x.name.replace(/Microsoft |Google /, '').slice(0, 22)])])}
      ${sel('voiceRate', 'Скорость речи', icon('next'), [[0.8, 'Медленно'], [1, 'Обычно'], [1.2, 'Быстро']])}
      <div class="list-item"><span style="flex:1" class="muted">${ttsAvailable() ? (voices().length ? 'Русских голосов найдено: ' + voices().length : 'Русский голос не найден — установите его в настройках речи Windows/Android.') : 'Озвучка не поддерживается в этом браузере.'}</span><button class="btn sm gray" data-a="testvoice">Проверить</button></div>
      ${sel('goal', 'Цель на день', icon('bolt', 24), [[10, '10 опыта'], [20, '20 опыта'], [30, '30 опыта'], [50, '50 опыта']])}
    </div>
    <div class="cap">Доска</div>
    <div class="card" style="padding:4px 18px">
      ${sel('board', 'Тема доски', icon('play', 24), boards)}
      ${sel('pieces', 'Фигуры', '♞', PIECE_SETS)}
      <div class="piece-prev">${['wK', 'wQ', 'wN', 'bK', 'bQ', 'bN'].map(x => `<img src="assets/pieces/${s.settings.pieces || 'cburnett'}/${x}.svg" alt="">`).join('')}</div>
      ${sel('speed', 'Скорость анимации фигур', icon('next'), [['fast', 'Быстро'], ['normal', 'Обычно'], ['slow', 'Медленно']])}
      ${sw('coords', 'Координаты на доске', icon('target', 24))}
      ${sw('dots', 'Показывать возможные ходы', icon('check', 24))}
      ${sw('autoQueen', 'Всегда превращать в ферзя', icon('crown', 24))}
    </div>
    <div class="cap">Цвет тренера Хопа</div>
    <div class="card hop-colors">${HOP_COLORS.map(([k, t, c]) => `<button class="hc ${hopColor() === k ? 'on' : ''}" data-hc="${k}" title="${t}" style="--c:${c.body}"><i></i><span>${t}</span></button>`).join('')}</div>
    <div class="cap">Для детей</div>
    <button class="card kids-entry" data-a="kids" style="width:100%;border:2px solid var(--line);font:inherit;color:inherit;cursor:pointer;text-align:left"><span style="font-size:34px">🧸</span><div style="flex:1"><b>ХОД КИДС · 3–7 лет</b><div class="muted" style="font-size:13px">Игры с фигурами, голос, наклейки. Без онлайна. Выход — через родительский замок.</div></div><span class="btn sm orange">Включить</span></button>
    ${installLink() ? `<div class="cap">Приложение</div><a class="card row" style="gap:12px;text-decoration:none;color:inherit" href="download/" target="_blank" rel="noopener"><span style="font-size:28px">📲</span><div style="flex:1"><b>Скачать приложение</b><div class="muted" style="font-size:13px">Android, Windows, iPhone — с видео-инструкцией</div></div><span style="font-size:22px">›</span></a>` : ''}
    <div class="cap">Напоминание</div>
    <div class="card row" style="gap:12px"><span style="font-size:28px">⏰</span><div style="flex:1"><b>Напоминать о занятиях</b><div class="muted" style="font-size:13px">${window.Capacitor || PUSH_SERVER ? 'Каждый день в выбранное время — даже если ХОД закрыт' : 'Пока ХОД открыт; в установленном ХОД на Android — и в фоне'}</div></div><input type="time" data-remind value="${s.settings.remind || ''}" class="time-in"></div>
    <div class="cap">Синхронизация между устройствами</div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      ${(store.activeAccount() || {}).google ? `<div class="row" style="gap:10px"><span style="font-size:24px">✅</span><div style="flex:1"><b>Google: ${(store.activeAccount().google.email || '')}</b><div class="muted" style="font-size:13px">Прогресс автоматически сохраняется в твоём Google Drive</div></div><button class="btn sm gray" data-a="g-sync">Синхр.</button></div>` : `<button class="btn-google" data-a="g-link"><span>Привязать Google — синхронизация без PIN</span></button><div class="or"><span>или через логин и PIN</span></div>`}
      <details class="more-sync"><summary>Без Google: логин и PIN</summary>
      <p class="muted" style="margin:6px 0;font-size:14px">Копия профиля шифруется твоим логином и PIN и хранится на бесплатном сервере. На другом устройстве: «Войти в профиль» → «Загрузить из облака» с тем же логином и PIN.</p>
      <input data-sl placeholder="Логин" value="${(store.activeAccount() || {}).username || ''}" class="txt-in"><input data-sp placeholder="PIN (4–8 цифр)" type="password" inputmode="numeric" class="txt-in">
      <div class="row"><button class="btn blue" style="flex:1" data-a="sync-up">☁️ Сохранить в облако</button><button class="btn ghost" style="flex:1" data-a="sync-down">Загрузить</button></div>
      </details>
      ${sw('autoSync', 'Синхронизировать автоматически', '🔄')}
    </div>
    <button class="btn ghost wide" data-a="name">Изменить имя</button>
    <button class="btn ghost wide" data-a="survey">Пройти опрос заново</button>
    <div class="row"><button class="btn gray" style="flex:1" data-a="export">Сохранить прогресс</button><button class="btn gray" style="flex:1" data-a="import">Загрузить</button></div>
    <div class="cap">Аккаунт</div>
    <div class="row"><button class="btn ghost" style="flex:1" data-a="switch">Сменить профиль</button><button class="btn ghost" style="flex:1" data-a="newacc">Новый профиль</button></div>
    <button class="btn gray wide" data-a="logout">Выйти</button>
    <button class="btn gray wide" style="--fg:var(--red)" data-a="reset">Сбросить прогресс</button>
    <button class="btn gray wide" style="--fg:var(--red)" data-a="delacc">Удалить профиль</button>
    <p class="muted" style="font-size:12px;text-align:center">ХОД 5.7 · фигуры: cburnett, merida (GPLv2+), chessnut (Apache 2.0), celtic/fantasy/spatial (MIT), papercut/totoy (CC BY 4.0), mpchess (GPLv3), rhosgfx (CC0) · движок Stockfish 17.1 (GPLv3)</p>
  </div>`);
  v.appendChild(p);
  p.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { const k2 = b.dataset.set; s.settings[k2] = !s.settings[k2]; store.save(); applyTheme(); b.classList.toggle('on'); sfx.tap(); if (k2 === 'autoSync' && !s.settings.autoSync) forgetCred(); if (k2 === 'autoSync' && s.settings.autoSync) toast('Нажми «Сохранить в облако» с логином и PIN — дальше будет автоматически'); });
  p.querySelectorAll('[data-hc]').forEach(x => x.onclick = () => { sfx.tap(); setHopColor(x.dataset.hc); go('profile'); toast('Хоп сменил цвет! 🎨'); });
  $('[data-remind]', p).onchange = async (e) => { const ok = await setReminder(e.target.value); if (ok && e.target.value) toast(`Напомню в ${e.target.value} ⏰`); };
  p.querySelectorAll('[data-sel]').forEach(x => x.onchange = (e) => { const k2 = x.dataset.sel; if (k2 === 'goal') s.goal = +e.target.value; else s.settings[k2] = e.target.value; store.save(); applyTheme(); renderChrome(); if (k2 === 'pieces') { const pv = p.querySelector('.piece-prev'); if (pv) pv.querySelectorAll('img').forEach(im => { im.src = im.src.replace(/pieces\/[^/]+\//, 'pieces/' + e.target.value + '/'); }); } });
  p.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { const g = games[+b.dataset.an]; openAnalysis({ moves: g.moves, me: g.me, white: g.white, black: g.black, whiteElo: s.rating, blackElo: s.rating }); });
  p.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'linked') { v.innerHTML = ''; return renderLinked(v, { back: () => go('profile') }); }
    if (a === 'pgn') return openPgnImport();
    if (a === 'kids') { const K = await import('./kids.js'); K.setKids(true); K.renderKids({ onExit: () => location.reload() }); return; }
    if (a === 'avatar') openAvatarEditor(() => go('profile'));
    if (a === 'switch') showLogin({});
    if (a === 'newacc' || a === 'logout') { store.logout(); location.reload(); }
    if (a === 'delacc' && await confirmBox('Удалить профиль и весь его прогресс с этого устройства?', 'Удалить')) { store.deleteAccount(store.activeAccount().id); location.reload(); }
    if (a === 'testvoice') speak('Привет! Я Хоп. Давай играть в шахматы!');
    if (a === 'name') { const m = modal(`<h2>Как тебя зовут?</h2><input data-n value="${s.name || ''}" maxlength="24" style="font:inherit;font-size:18px;padding:14px;border-radius:14px;border:2px solid var(--line);background:var(--bg2);color:var(--text)"><button class="btn wide" data-ok>Сохранить</button>`); m.el.querySelector('[data-ok]').onclick = () => { s.name = m.el.querySelector('[data-n]').value.trim(); store.updateAccount({ name: s.name }); store.save(); m.close(); go('profile'); }; }
    if (a === 'survey') { runOnboarding({ redo: true, onDone: () => go('home') }); }
    if (a === 'g-link' || a === 'g-sync') {
      const G = await import('./google.js');
      if (!G.googleConfigured()) return toast('Вход через Google ещё не включён (нужен Client ID — см. README)');
      try { b.disabled = true; if (a === 'g-link') { await G.googleToken(); const pr = await G.googleProfile(); store.updateAccount({ google: { sub: pr.sub, email: pr.email, picture: pr.picture } }); }
        await syncNow({ quiet: false }); sfx.complete(); toast('Синхронизировано с Google Drive ☁️'); go('profile'); }
      catch { toast('Не удалось подключиться к Google'); } finally { b.disabled = false; }
      return;
    }
    if (a === 'sync-up' || a === 'sync-down') {
      const l = $('[data-sl]', p).value.trim(), pn = $('[data-sp]', p).value.trim();
      if (!l || !/^\d{4,8}$/.test(pn)) return toast('Введи логин и PIN из 4–8 цифр');
      try {
        if (a === 'sync-up') { b.disabled = true; rememberCred(l, pn); await syncNow({ quiet: false }); sfx.complete(); toast('Профиль сохранён в облако ☁️'); }
        else { b.disabled = true; const o = await syncDown(l, pn); if (!o) { toast('В облаке нет профиля с таким логином и PIN'); } else if (await confirmBox(`Найден профиль «${o.name || l}»: ${o.xp} опыта. Заменить текущий прогресс?`, 'Загрузить')) { store.importData(JSON.stringify(o)); sfx.complete(); location.reload(); } }
      } catch (e) { toast('Нет связи с сервером или неверный PIN'); } finally { b.disabled = false; }
      return;
    }
    if (a === 'export') { const blob = new Blob([store.exportData()], { type: 'application/json' }); const u = URL.createObjectURL(blob); const x = document.createElement('a'); x.href = u; x.download = 'hod-progress.json'; x.click(); URL.revokeObjectURL(u); }
    if (a === 'import') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { store.importData(await i.files[0].text()); applyTheme(); toast('Прогресс загружен'); go('home'); } catch { toast('Не удалось прочитать файл'); } }; i.click(); }
    if (a === 'reset' && await confirmBox('Сбросить весь прогресс? Это нельзя отменить.', 'Сбросить')) { store.reset(); location.reload(); }
  });
}
// ---------- конструктор аватара ----------
const AV_TABS = [['skin', 'Кожа'], ['face', 'Форма лица'], ['hair', 'Причёска'], ['hairColor', 'Цвет волос'], ['eyes', 'Глаза'], ['eyeColor', 'Цвет глаз'], ['brows', 'Брови'], ['mouth', 'Рот'], ['details', 'Детали'], ['beard', 'Борода'], ['glasses', 'Очки'], ['earrings', 'Серьги'], ['hat', 'Головной убор'], ['shirt', 'Одежда'], ['shirtColor', 'Цвет одежды'], ['extra', 'Аксессуары'], ['bg', 'Фон']];
function openAvatarEditor(onSave) {
  const s = S(); let cur = { ...AV_DEFAULT, ...(s.avatar || {}) }; let tabK = 'skin';
  const m = modal(`<h2>Твой аватар</h2><div class="av-preview" data-pv></div><div class="av-tabs" data-tabs></div><div class="av-grid" data-grid></div><div class="row"><button class="btn gray" style="flex:1" data-rnd>🎲 Случайно</button><button class="btn" style="flex:1" data-ok>Сохранить</button></div>`);
  const price = (k, i) => { const L = AV_LOCKED[k]; if (!L) return 0; const name = AV_OPTS[k][i]; const pr = L[name] ?? L[i]; return pr && !s.owned.av.includes(k + ':' + i) ? pr : 0; };
  const draw = () => {
    $('[data-pv]', m.el).innerHTML = avatarSVG(cur, 150);
    $('[data-tabs]', m.el).innerHTML = AV_TABS.map(([k, t]) => `<button class="${k === tabK ? 'on' : ''}" data-t="${k}">${t}</button>`).join('');
    $('[data-grid]', m.el).innerHTML = AV_OPTS[tabK].map((_, i) => { const pr = price(tabK, i); return `<button class="${cur[tabK] === i ? 'on' : ''}" data-o="${i}">${avatarSVG({ ...cur, [tabK]: i }, 64)}${pr ? `<span class="price">💎${pr}</span>` : ''}</button>`; }).join('');
    m.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sfx.tap(); tabK = b.dataset.t; draw(); });
    m.el.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
      const i = +b.dataset.o; const pr = price(tabK, i);
      if (pr) { if (s.gems < pr) { toast(`Нужно ${pr} 💎 — проходи уроки и открывай сундуки!`); return; } if (!(await confirmBox(`Купить за ${pr} 💎?`, 'Купить'))) return; s.gems -= pr; s.owned.av.push(tabK + ':' + i); store.save(); sfx.unlock(); }
      sfx.tap(); cur[tabK] = i; draw();
    });
  };
  $('[data-rnd]', m.el).onclick = () => { sfx.tap(); for (const k of Object.keys(AV_OPTS)) { let i; do { i = Math.floor(Math.random() * AV_OPTS[k].length); } while (price(k, i)); cur[k] = i; } draw(); };
  $('[data-ok]', m.el).onclick = () => { s.avatar = cur; store.save(); sfx.complete(); m.close(); onSave && onSave(); };
  draw();
}
// ---------- магазин ----------
// Нажатие на Хопа на пути — он реагирует фразой и подпрыгивает
document.addEventListener('click', (e) => { const m = e.target.closest && e.target.closest('.path-art .mascot'); if (!m) return; const a = m.closest('.path-art'); if (a.classList.contains('hop-jump')) return; setTimeout(() => a.classList.remove('hop-jump'), 600); sfx.tap(); a.classList.remove('hop-jump'); void a.offsetWidth; a.classList.add('hop-jump'); const t = Math.random() < .5 ? pickLine('idle') : pickLine('tips'); toast('🐴 ' + t); try { speak(t); } catch {} });
function renderShop(v) {
  const s = S();
  const item = (ic, title, desc, price, key, disabled) => `<div class="shop-item"><div class="si">${ic}</div><div style="flex:1"><b>${title}</b><div class="muted" style="font-size:14px">${desc}</div></div><button class="btn sm ${disabled ? 'gray' : 'blue'}" data-buy="${key}" ${disabled ? 'disabled' : ''}>${disabled || `💎 ${price}`}</button></div>`;
  const BOARDS = BOARD_THEMES.slice(1).map(([k, t, l, d, pr]) => [k, t + ' доска', l, d, pr]);
  const sw = (l, d) => `<div class="swatch"><i style="background:${l}"></i><i style="background:${d}"></i><i style="background:${d}"></i><i style="background:${l}"></i></div>`;
  const p = el(`<div class="page">
    <div class="row" style="justify-content:space-between"><h2>Магазин</h2><span class="stat gems">${icon('gem', 24)}${s.gems}</span></div>
    <div class="card row">${mascotSVG('cheer', { size: 80 })}<p class="muted" style="margin:0">Всё в ХОД бесплатно. Кристаллы зарабатываются уроками, сундуками и заданиями дня — трать их на приятные бонусы!</p></div>
    <div class="cap">Бонусы</div>
    <div class="card" style="padding:0 18px">
      ${item(icon('snow', 52), 'Заморозка серии', `Сохранит серию, если пропустишь день. Есть: ${s.freeze} из 4`, 200, 'freeze', s.freeze >= 4 ? 'Максимум' : '')}
      ${item(icon('bolt', 52), 'Двойной опыт на 15 минут', store.boostOn() ? 'Уже действует!' : 'Все очки опыта ×2', 100, 'boost', store.boostOn() ? 'Активно' : '')}
      ${item(icon('bolt', 52).replace(/#ffc800/g, '#ce82ff'), 'Двойной опыт на 1 час', 'Для длинной тренировки', 300, 'boost60', store.boostOn() ? 'Активно' : '')}
      ${item(icon('snow', 52), 'Набор заморозок ×2', 'Сразу две заморозки серии (максимум 4)', 350, 'freeze2', s.freeze >= 3 ? 'Максимум' : '')}
    </div>
    <div class="cap">Темы доски</div>
    <div class="card" style="padding:0 18px">${BOARDS.map(([k, t, l, d, pr]) => item(sw(l, d), t, 'Цвета клеток для уроков и игры', pr, 'board:' + k, s.owned.board.includes(k) ? (s.settings.board === k ? 'Выбрана' : 'Куплено') : '')).join('')}</div>
    <div class="cap">Наряды для Хопа · ${HOP_OUTFITS.length - 1}</div>
    <div class="hop-wardrobe">${HOP_OUTFITS.map(([k, t, pr]) => { const own = k === 'none' || (s.owned.hop || []).includes(k), on = hopOutfit() === k; return `<button class="hw ${on ? 'on' : ''}" data-hop="${k}">${mascotSVG('happy', { size: 78, outfit: k })}<b>${t}</b><span>${on ? 'Надето' : own ? 'Надеть' : '💎 ' + pr}</span></button>`; }).join('')}</div>
    <div class="cap">Для аватара</div>
    <p class="muted" style="margin:0">Корона, повязка, солнечные очки и яркие цвета волос — в конструкторе аватара (значок 💎).</p>
    <button class="btn ghost wide" data-av>Открыть конструктор аватара</button>
  </div>`);
  v.appendChild(p);
  $('[data-av]', p).onclick = () => openAvatarEditor(() => go('shop'));
  p.querySelectorAll('[data-hop]').forEach(b => b.onclick = async () => {
    const k = b.dataset.hop, pr = HOP_OUTFITS.find(x => x[0] === k)[2]; s.owned.hop = s.owned.hop || [];
    if (k !== 'none' && !s.owned.hop.includes(k)) {
      if (s.gems < pr) { sfx.wrong(); toast(`Не хватает ${pr - s.gems} 💎`); return; }
      if (!(await confirmBox(`Купить наряд для Хопа за ${pr} 💎?`, 'Купить'))) return;
      s.gems -= pr; s.owned.hop.push(k); confetti(40); sfx.unlock();
    } else sfx.tap();
    setHopOutfit(k); store.save(); go('shop');
  });
  p.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
    const k = b.dataset.buy; const price = { freeze: 200, boost: 100, boost60: 300, freeze2: 350 }[k] || BOARDS.find(x => 'board:' + x[0] === k)[4];
    if (s.gems < price) { sfx.wrong(); toast(`Не хватает ${price - s.gems} 💎`); return; }
    if (!(await confirmBox(`Купить за ${price} 💎?`, 'Купить'))) return;
    s.gems -= price;
    if (k === 'freeze') s.freeze++;
    else if (k === 'freeze2') s.freeze = Math.min(4, s.freeze + 2);
    else if (k === 'boost') s.boostUntil = Date.now() + 15 * 60000;
    else if (k === 'boost60') s.boostUntil = Date.now() + 60 * 60000;
    else { const bk = k.split(':')[1]; s.owned.board.push(bk); s.settings.board = bk; applyTheme(); }
    store.save(); sfx.unlock(); confetti(50); toast('Покупка совершена!'); go('shop');
  });
}
const levelName = (l) => ['новичок', 'знает ходы', 'любитель', 'опытный', 'сильный'][l || 0];

// ---------- Ударный режим ----------
function showStreak() {
  const k = store.streak(); const d = new Date(); const y = d.getFullYear(), mo = d.getMonth();
  const first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate(), shift = (first.getDay() + 6) % 7;
  const key = (dd) => `${y}-${String(mo + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  let cells = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(x => `<div class="h">${x}</div>`).join('') + '<div></div>'.repeat(shift);
  for (let i = 1; i <= days; i++) {
    const on = !!S().days[key(i)], prev = i > 1 && !!S().days[key(i - 1)], nx = i < days && !!S().days[key(i + 1)];
    const run = on && (prev || nx);
    cells += `<div class="d ${on ? 'on' : ''} ${run ? 'run' : ''} ${run && !prev ? 'first' : ''} ${run && !nx ? 'last' : ''} ${i === d.getDate() ? 'today' : ''}"><span>${i}</span></div>`;
  }
  const activeDays = Object.keys(S().days).filter(x => x.startsWith(`${y}-${String(mo + 1).padStart(2, '0')}`)).length;
  modal(`<div class="streak-hero"><div><div class="n">${k}</div><b>${plural(k, 'день', 'дня', 'дней')} в ударе!</b></div>${icon('flame', 90).replace('currentColor', '#ffc800')}</div>
    <p class="muted" style="margin:0">${k ? 'Занимайся каждый день, чтобы огонь не погас.' : 'Пройди урок сегодня, чтобы зажечь огонь!'}</p>
    <div class="row" style="justify-content:space-between"><h3>${MONTHS[mo]} ${y}</h3><span class="muted">${activeDays} ${plural(activeDays, 'день', 'дня', 'дней')} занятий</span></div>
    <div class="cal">${cells}</div>
    <div class="card"><b>Цель ударного режима</b><div class="bar" style="margin-top:10px"><i style="width:${Math.min(100, k / 7 * 100)}%;background:var(--orange)"></i></div><span class="muted" style="font-size:14px">${Math.min(k, 7)} / 7 дней</span></div>
    <button class="btn orange wide" data-close>Продолжить</button>`);
}
function showStreakUp(k) {
  const back = el(`<div class="onb" style="z-index:250;align-items:center;justify-content:center;text-align:center;gap:16px;padding:24px">
    <div style="color:var(--orange);animation:pop .5s cubic-bezier(.3,1.6,.5,1)">${icon('flame', 150)}</div>
    <div style="font-size:72px;font-weight:900;color:var(--orange);line-height:1">${k}</div>
    <h1 style="color:var(--orange)">${plural(k, 'день', 'дня', 'дней')} в ударе!</h1>
    <p class="muted" style="max-width:320px">${k === 1 ? 'Огонь зажжён! Приходи завтра, чтобы продлить ударный режим.' : 'Отлично! Занимайся каждый день — так навыки закрепляются лучше всего.'}</p>
    <button class="btn orange" style="min-width:260px">Продолжить</button></div>`);
  document.body.appendChild(back); sfx.complete(); confetti(60);
  $('.btn', back).onclick = () => { back.remove(); go(tab); };
}

// Обновить страницу: сначала синхронизируем прогресс и подтягиваем новую версию файлов
async function hardReload() {
  try { const { syncNow } = await import('./social.js'); await Promise.race([syncNow(), sleep(3000)]); } catch {}
  try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch {}
  location.reload();
}
window.addEventListener('hod-synced', () => { if (!document.querySelector('.lesson,.onb,.play-layout,.an')) go(tab); });
// ---------- запуск ----------
function routeHash() { if (handleRaceHash((v2) => { go('practice'); const vv = $('#view'); vv.innerHTML = ''; renderRace(vv, { back: () => go('practice'), ...v2 }); })) return; const r = handleHash((g) => { go('friends'); openCorr($('#view'), g, go); }); if (r === 'friends') go('friends'); }
async function boot() {
  window.__hodReady = true;
  applyTheme(); shell();
  const splash = el(`<div class="splash"><div style="text-align:center">${mascotSVG('wave', { size: 170 })}<div class="word">ХОД</div></div></div>`);
  document.body.appendChild(splash);
  await sleep(900); splash.style.opacity = 0; setTimeout(() => splash.remove(), 400);
  if (store.applyFreeze()) setTimeout(() => toast('❄️ Заморозка спасла твою серию!'), 1200);
  if (!store.activeAccount()) { go('home'); showWelcome({ onStart: (o = {}) => runOnboarding({ onDone: () => o.skipRegister || store.activeAccount() ? location.reload() : showRegister({ onDone: () => location.reload() }) }) }); }
  else if (!S().onboarded) runOnboarding({ onDone: () => { go('home'); routeHash(); } }); else { go('home'); routeHash(); }
  window.addEventListener('hashchange', routeHash);
  if (store.activeAccount() && S().kidsMode) import('./kids.js').then(K => K.renderKids({ onExit: () => location.reload() }));
  setTimeout(() => { if (store.activeAccount() && !S().kidsMode) { autoConnect(); startSocial(); } }, 2500);
  let naT = null; store.subscribe(() => { clearTimeout(naT); naT = setTimeout(() => import('./social.js').then(m => m.noteActivity()), 1500); checkAchievements(); if (document.querySelector('.lesson,.onb')) return; renderChrome(); });
  checkAchievements();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
