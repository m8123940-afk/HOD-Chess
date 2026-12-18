// Гонка задач: кто решит больше за отведённое время. Одинаковый набор задач по «зерну» — честное соревнование по ссылке.
import { Board } from './board.js';
import { mascotSVG } from './mascot.js';
import { avatarSVG } from './avatar.js';
import { icon } from './icons.js';
import { sfx } from './sound.js';
import { el, $, toast, confetti, sleep } from './ui.js';
import { game, uciMove, legalDests, checkGoal } from './rules.js';
import { PUZZLES } from './puzzles.js';
import { speak } from './voice.js';
import * as store from './store.js';

const S = () => store.state();
const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
// последовательность: от лёгких к трудным, только задачи в один ход
function sequence(seed) {
  const R = rng(seed); const pool = PUZZLES.filter(p => p.theme !== 'mate2');
  const bands = [[0, 800], [800, 1000], [1000, 1200], [1200, 1400], [1400, 1700], [1700, 3000]];
  const out = []; for (let i = 0; i < 60; i++) { const [lo, hi] = bands[Math.min(bands.length - 1, Math.floor(i / 8))]; const c = pool.filter(p => p.r >= lo && p.r < hi && !out.includes(p)); out.push(c[Math.floor(R() * c.length)] || pool[Math.floor(R() * pool.length)]); }
  return out;
}
let pendingChallenge = null;
export function handleRaceHash(open) {
  if (!location.hash.startsWith('#race=')) return false;
  try { pendingChallenge = b64d(location.hash.slice(6)); history.replaceState(null, '', location.origin + location.pathname); open({ challenge: pendingChallenge }); return true; } catch { return false; }
}
async function share(text, url) {
  try { if (navigator.share) { await navigator.share({ title: 'ХОД — гонка задач', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Ссылка скопирована — отправь другу'); } catch { prompt('Скопируй ссылку:', url); }
}
const me = () => ({ n: S().name || 'Игрок', a: S().avatar });

export function renderRace(v, { back, challenge } = {}) {
  const s = S(); const ch = challenge || null;
  const dur = ch ? ch.d : (s.raceDur || 180);
  const p = el(`<div class="page">
    <div class="row"><button class="icon-btn" data-back>${icon('back')}</button><h2>Гонка задач</h2></div>
    ${ch ? `<div class="card row" style="gap:14px">${avatarSVG(ch.r[0].a, 60)}<div><b>${ch.r.map(x => `${x.n}: ${x.s}`).join(' · ')}</b><div class="muted">Вызов! Те же задачи, ${dur / 60} мин. Сможешь решить больше?</div></div></div>`
      : `<div class="card row">${mascotSVG('cheer', { size: 90 })}<div><b>Реши как можно больше задач за отведённое время.</b><p class="muted" style="margin:6px 0 0">3 ошибки — и гонка окончена. Задачи становятся всё сложнее. Твой рекорд: <b>${s.raceBest || 0}</b></p></div></div>
    <div class="cap">Время</div><div class="levels" style="grid-template-columns:repeat(3,1fr)">${[60, 180, 300].map(d => `<button class="lvl ${d === dur ? 'sel' : ''}" data-d="${d}">${d / 60} мин</button>`).join('')}</div>`}
    <button class="btn wide" data-go>${ch ? 'Принять вызов' : 'Старт'}</button>
  </div>`);
  v.appendChild(p);
  $('[data-back]', p).onclick = back;
  p.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { s.raceDur = +b.dataset.d; store.save(); v.innerHTML = ''; renderRace(v, { back }); });
  $('[data-go]', p).onclick = () => { v.innerHTML = ''; run(v, { back, seed: ch ? ch.seed : Math.floor(Math.random() * 1e9), dur, challenge: ch }); };
}

function run(v, { back, seed, dur, challenge }) {
  const list = sequence(seed); let idx = 0, score = 0, strikes = 0, left = dur, over = false;
  const root = el(`<div class="play-layout"><div class="board-col" style="display:flex;flex-direction:column;gap:10px">
    <div class="play-bar"><div class="player" style="font-size:28px;color:var(--green)">${icon('check', 28)}<span data-sc>0</span></div><div data-str style="font-size:22px;letter-spacing:4px"></div><div class="player" style="font-size:28px" data-tm></div></div>
    <div class="prompt-strip" data-q></div><div data-board></div></div>
    <div class="side"><div class="speech" data-say>${mascotSVG('cheer', { size: 56 })}<div class="bubble">Поехали! Быстро, но внимательно.</div></div></div></div>`);
  v.appendChild(root); speak('Поехали!');
  const b = new Board($('[data-board]', root), { orientation: 'w' }); let g = null, cur = null;
  const upd = () => { $('[data-sc]', root).textContent = score; $('[data-str]', root).innerHTML = '<span style="color:var(--red)">✕</span>'.repeat(strikes) + '<span style="color:var(--line)">✕</span>'.repeat(3 - strikes); $('[data-tm]', root).textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; $('[data-tm]', root).style.color = left <= 10 ? 'var(--red)' : 'var(--text)'; };
  function load() {
    cur = list[idx % list.length]; g = game(cur.fen); const side = cur.fen.split(' ')[1];
    b.flip(side); b.set(cur.fen, false); b.clearMarks(); b.arrows([]); b.enabled = true;
    $('[data-q]', root).innerHTML = `${cur.theme === 'mate1' ? 'Мат в 1' : 'Лучший ход'} · ход ${side === 'w' ? 'белых' : 'чёрных'}`;
  }
  b.setDests((sq) => { if (over || !g) return []; const pc = g.get(sq); return pc && pc.color === g.turn() ? legalDests(g, sq) : []; });
  b.onMove = async (f, t, pr) => {
    const uci = f + t + (pr || ''); const fen = g.fen();
    const ok = cur.accept.includes(uci.slice(0, 4)) || cur.accept.includes(uci) || checkGoal(fen, uci, { goal: 'mate' });
    const m = uciMove(g, uci); b.set(g.fen()); b.setMarks({ last: [f, t] }); m && m.captured ? sfx.capture() : sfx.move();
    b.enabled = false;
    if (ok) { score++; sfx.correct(); b.flash(t, true); if (score % 5 === 0) $('[data-say]', root).innerHTML = `${mascotSVG('wow', { size: 56 })}<div class="bubble">${score} решено! Темп отличный!</div>`; }
    else { strikes++; sfx.wrong(); b.flash(t, false); b.arrows([{ from: cur.line[0].slice(0, 2), to: cur.line[0].slice(2, 4), c: 'g' }]); }
    upd(); await sleep(ok ? 350 : 900);
    if (strikes >= 3) return end('3 ошибки');
    idx++; if (!over) load();
  };
  const timer = setInterval(() => { if (over) return; left--; upd(); if (left <= 0) end('Время вышло'); }, 1000);
  function end(why) {
    if (over) return; over = true; clearInterval(timer); b.enabled = false;
    const s = S(); const best = score > (s.raceBest || 0); if (best) s.raceBest = score; if (score) store.addXP(Math.min(30, score * 2)); s.gems += Math.min(20, score); s.stats.puzzles += score + strikes; s.stats.correct += score; store.save();
    const res = { seed, d: dur, r: [...(challenge ? challenge.r : []), { ...me(), s: score }] };
    const sorted = [...res.r].sort((a, b2) => b2.s - a.s); const iWin = challenge && sorted[0].s === score && sorted[0].n === me().n;
    (best || iWin) ? (confetti(), sfx.complete()) : sfx.fail();
    const txt = challenge ? (iWin ? 'Ты победил в гонке!' : sorted[0].s === score ? 'Ничья!' : `Победил ${sorted[0].n}. Реванш?`) : best ? 'Новый рекорд!' : 'Хорошая гонка!';
    speak(`${why}. ${txt} Решено задач: ${score}.`);
    v.innerHTML = '';
    const p = el(`<div class="page" style="text-align:center;align-items:center">
      ${mascotSVG(best || iWin ? 'cheer' : 'happy', { size: 150 })}<h1>${txt}</h1><p class="muted">${why}</p>
      <div style="font-size:64px;font-weight:900;color:var(--green)">${score}</div><p class="muted" style="margin-top:-10px">решено задач · рекорд ${S().raceBest || 0}</p>
      ${res.r.length > 1 ? `<div class="card" style="width:100%;padding:4px 16px">${sorted.map((x, i) => `<div class="list-item">${i === 0 ? '🏆' : `${i + 1}.`}${avatarSVG(x.a, 40)}<b style="flex:1;text-align:left">${x.n}</b><b>${x.s}</b></div>`).join('')}</div>` : ''}
      <button class="btn blue wide" data-share>${challenge ? 'Отправить результат' : 'Вызвать друга на эти же задачи'}</button>
      <button class="btn wide" data-again>Ещё гонка</button><button class="btn gray wide" data-back>Назад</button></div>`);
    v.appendChild(p);
    $('[data-share]', p).onclick = () => share(challenge ? `Мой результат в гонке: ${score}!` : `Я решил ${score} задач за ${dur / 60} мин в ХОД. Сможешь больше?`, `${location.origin}${location.pathname}#race=${b64e(res)}`);
    $('[data-again]', p).onclick = () => { v.innerHTML = ''; renderRace(v, { back }); };
    $('[data-back]', p).onclick = back;
  }
  const obs = new MutationObserver(() => { if (!document.body.contains(root) && !over) { over = true; clearInterval(timer); obs.disconnect(); } }); obs.observe(v, { childList: true });
  upd(); load();
}
