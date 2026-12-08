// Опрос в начале: подбираем стартовую точку курса и цель
import { mascotSVG } from './mascot.js';
import { icon } from './icons.js';
import { el, $ } from './ui.js';
import { sfx, unlockAudio } from './sound.js';
import { flatNodes, QUICK_CHECK } from './course.js';
import { openLesson } from './lesson.js';
import * as store from './store.js';
import { speak } from './voice.js';

const LEVELS = [
  { t: 'Я новичок', d: 'Не знаю, как ходят фигуры', bars: 1 },
  { t: 'Знаю, как ходят фигуры', d: 'Но почти не играл', bars: 2 },
  { t: 'Играю иногда', d: 'Знаю все правила', bars: 3 },
  { t: 'Играю регулярно', d: 'Знаю тактику: вилки, связки', bars: 4 },
  { t: 'Играю серьёзно', d: 'Рейтинг 1500+', bars: 5 },
];
const RULES = [{ k: 'castle', t: 'Рокировка', l: 'l-castle' }, { k: 'ep', t: 'Взятие на проходе', l: 'l-enpassant' }, { k: 'stale', t: 'Пат', l: 'l-stalemate' }, { k: 'promo', t: 'Превращение пешки', l: 'l-pawn-1' }];
const GOALS = [{ k: 'play', t: 'Научиться играть' }, { k: 'tactics', t: 'Тактика и комбинации' }, { k: 'openings', t: 'Дебюты' }, { k: 'endgame', t: 'Эндшпиль' }];
const TIME = [{ m: 5, xp: 10, t: 'Спокойно' }, { m: 10, xp: 20, t: 'Обычно' }, { m: 15, xp: 30, t: 'Серьёзно' }, { m: 20, xp: 50, t: 'Интенсивно' }];
// с какого урока начинать для каждого уровня
const START_AT = ['l-coords-1', 'l-value-1', 'l-safe-1', 'l-fork-0', 'l-m2-1'];

const bars = (n) => `<svg width="34" height="28" viewBox="0 0 34 28">${[0, 1, 2, 3, 4].map(i => `<rect x="${i * 7}" y="${24 - i * 5 - 4}" width="5" height="${i * 5 + 4}" rx="2" fill="${i < n ? '#1cb0f6' : 'var(--line)'}"/>`).join('')}</svg>`;

export function runOnboarding({ redo = false, onDone }) {
  const s = store.state(); const ans = { level: null, rules: new Set(), goals: new Set(), time: 1, name: s.name || '' };
  const root = el(`<div class="onb"><div class="lesson-top"><button class="icon-btn" data-back>${icon('back')}</button><div class="bar"><i style="width:0;background:var(--green)"></i></div><div style="width:44px"></div></div><div class="onb-body"><div class="onb-inner"></div></div><div class="lesson-foot"><div class="foot-inner"><div class="grow"></div><button class="btn" data-next style="min-width:200px">Продолжить</button></div></div></div>`);
  document.body.appendChild(root);
  const inner = $('.onb-inner', root), nextB = $('[data-next]', root), bar = $('.bar>i', root);
  let i = 0;
  const pages = [
    () => { $('.lesson-top', root).style.visibility = 'hidden'; inner.innerHTML = `<div class="onb-hero" style="min-height:60vh;justify-content:center">${mascotSVG('wave', { size: 200 })}<h1>Привет! Я Хоп.</h1><p class="muted" style="font-size:17px;max-width:380px">Научу тебя играть в шахматы — бесплатно, весело и по 5 минут в день.</p></div>`; nextB.textContent = 'Начать'; nextB.disabled = false; },
    () => { $('.lesson-top', root).style.visibility = ''; speech('Как тебя зовут?'); inner.insertAdjacentHTML('beforeend', `<input data-name maxlength="24" placeholder="Имя (необязательно)" value="${ans.name}" style="font:inherit;font-size:18px;padding:16px;border-radius:14px;border:2px solid var(--line);background:var(--bg2);color:var(--text);outline:none">`); const inp = $('[data-name]', inner); inp.oninput = () => ans.name = inp.value.trim(); nextB.textContent = 'Продолжить'; nextB.disabled = false; },
    () => { speech('Насколько хорошо ты знаешь шахматы?'); list(LEVELS.map((l, k) => ({ html: `${bars(l.bars)}<div><div>${l.t}</div><div class="muted" style="font-size:14px;font-weight:700">${l.d}</div></div>`, sel: ans.level === k, on: () => { ans.level = k; } })), false); nextB.disabled = ans.level === null; },
    () => { if (ans.level < 2) return skip(); speech('Какие правила ты уже знаешь? Отметь все.'); list(RULES.map(r => ({ html: `<div>${r.t}</div>`, sel: ans.rules.has(r.k), on: (v) => v ? ans.rules.add(r.k) : ans.rules.delete(r.k) })), true); nextB.disabled = false; },
    () => { speech('Что хочешь прокачать?'); list(GOALS.map(g => ({ html: `<div>${g.t}</div>`, sel: ans.goals.has(g.k), on: (v) => v ? ans.goals.add(g.k) : ans.goals.delete(g.k) })), true); nextB.disabled = false; },
    () => { speech('Сколько времени в день готов заниматься?'); list(TIME.map((t, k) => ({ html: `<div style="flex:1">${t.m} минут в день</div><div class="muted">${t.t}</div>`, sel: ans.time === k, on: () => { ans.time = k; } })), false); nextB.disabled = false; },
    () => { if (ans.level < 2) return skip(); speech('Давай быстро проверим уровень: 4 задания. Не переживай, это не экзамен!'); inner.insertAdjacentHTML('beforeend', `<div style="display:grid;place-items:center">${mascotSVG('think', { size: 160 })}</div>`); nextB.textContent = 'Поехали'; nextB.disabled = false; nextB.dataset.check = '1'; },
    () => { finishPlan(); },
  ];
  function skip() { i += dir; show(); }
  let dir = 1;
  function speech(text) { speak(text); inner.innerHTML = `<div class="speech" style="padding:0">${mascotSVG('happy', { size: 110 })}<div class="bubble" style="font-size:18px">${text}</div></div>`; }
  function list(items, multi) {
    const box = el(`<div class="choices" style="padding:0"></div>`);
    items.forEach(it => { const b = el(`<button class="choice ${it.sel ? 'sel' : ''}" style="gap:16px">${it.html}</button>`); b.onclick = () => { sfx.tap(); if (multi) { b.classList.toggle('sel'); it.on(b.classList.contains('sel')); } else { box.querySelectorAll('.choice').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); it.on(true); nextB.disabled = false; } }; box.appendChild(b); });
    inner.appendChild(box);
  }
  function show() { delete nextB.dataset.check; bar.style.width = (i / (pages.length - 1) * 100) + '%'; pages[i](); }
  nextB.onclick = () => {
    unlockAudio(); sfx.tap();
    if (nextB.dataset.check) return quickCheck();
    dir = 1; i++; show();
  };
  $('[data-back]', root).onclick = () => { if (i > 0) { dir = -1; i--; show(); } };
  function quickCheck() {
    const steps = QUICK_CHECK;

    openLesson({ title: 'Проверка', steps, mode: 'placement', onDone: (r) => { ans.check = r.acc; i++; show(); } });
  }
  function finishPlan() {
    let lvl = ans.level ?? 0;
    if (ans.check != null && ans.check < 50 && lvl > 1) lvl = Math.max(1, lvl - 1);
    if (ans.check != null && ans.check === 100 && lvl === 2) lvl = 3;
    const start = START_AT[lvl];
    s.name = ans.name; s.survey = { level: lvl, rules: [...ans.rules], goals: [...ans.goals] }; s.goal = TIME[ans.time].xp;
    s.puzzleRating = [300, 500, 700, 900, 1200][lvl]; s.rating = [250, 400, 550, 800, 1100][lvl];
    // отмечаем пропущенные уроки, кроме незнакомых правил
    const nodes = flatNodes(); const idx = nodes.findIndex(n => n.id === start);
    const unknown = new Set(RULES.filter(r => !ans.rules.has(r.k)).map(r => r.l));
    if (redo) { for (const k of Object.keys(s.done)) if (s.done[k].skipped) delete s.done[k]; }
    nodes.slice(0, Math.max(0, idx)).forEach(n => { if (n.kind === 'chest') return; if (unknown.has(n.id) || s.done[n.id]) return; s.done[n.id] = { best: 0, times: 0, skipped: true }; });
    s.onboarded = true; store.save();
    const startNode = nodes.find(n => !s.done[n.id] && n.kind !== 'chest');
    $('.lesson-top', root).style.visibility = 'hidden';
    inner.innerHTML = `<div class="onb-hero" style="min-height:60vh;justify-content:center">${mascotSVG('cheer', { size: 200 })}<h1>${ans.name ? ans.name + ', твой' : 'Твой'} курс готов!</h1><p class="muted" style="font-size:17px;max-width:400px">Начнём с раздела <b style="color:var(--green)">«${startNode.unit.title}»</b>. Цель — ${TIME[ans.time].m} минут в день. Пропущенные уроки всегда можно пройти на Главной.</p></div>`;
    nextB.textContent = 'Начать обучение'; nextB.disabled = false;
    nextB.onclick = () => { sfx.complete(); root.remove(); onDone && onDone(); };
  }
  show();
}
