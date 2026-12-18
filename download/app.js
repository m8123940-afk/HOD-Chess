import { mascotSVG } from '../js/mascot.js';
import { icon } from '../js/icons.js';

// Хоп с «костной» анимацией (те же стили, что в приложении)
const hop = document.getElementById('hop');
if (hop) hop.innerHTML = mascotSVG('wave', { size: 150 });
for (const k of ['book', 'puzzle', 'analysis', 'friends', 'flame', 'gem']) { const e = document.getElementById('i-' + k); if (e) e.innerHTML = icon(k, 44); }

// Определяем устройство: подсвечиваем нужную кнопку
const ua = navigator.userAgent;
const os = /Android/i.test(ua) ? 'android' : /Windows/i.test(ua) ? 'windows' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : '';
const cta = document.getElementById('heroCta'), hint = document.getElementById('osHint');
if (os === 'android' || os === 'windows') {
  cta.dataset.os = os; document.querySelector(`[data-tile="${os}"]`)?.classList.add('mine'); setTab(os);
  const n = os === 'android' ? 'Android' : 'Windows';
  hint.innerHTML = `Мы увидели, что у тебя ${n}. Нужна инструкция? <a href="#install">Смотри ниже</a>.`;
} else if (os === 'ios') {
  document.querySelector('[data-tile="ios"]')?.classList.add('mine'); setTab('ios');
  hint.innerHTML = 'Мы увидели, что у тебя iPhone или iPad. Установка — ярлык через Safari, <a href="#install">смотри видео ниже</a>.';
}

// Вкладки инструкции
function setTab(t) {
  for (const b of document.querySelectorAll('.tabs [role=tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === t));
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== 'panel-' + t;
  for (const v of document.querySelectorAll('.panel video')) v.pause();
  document.querySelectorAll(`#panel-${t} .reveal`).forEach(e => e.classList.add('in'));
}
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

// Появление при прокрутке
const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = 'IntersectionObserver' in window && !rm ? new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 }) : null;
document.querySelectorAll('.reveal').forEach((e, i) => { e.style.setProperty('--d', (i % 4) * 70 + 'ms'); io ? io.observe(e) : e.classList.add('in'); });
