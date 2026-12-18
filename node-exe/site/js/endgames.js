// Тренировка эндшпилей и дебютных ловушек — отдельные разделы во вкладке «Укрепить»
import * as store from './store.js';
import { el, $, toast } from './ui.js';
import { sfx } from './sound.js';
import { mascotSVG } from './mascot.js';
import { openLesson } from './lesson.js';
import { COURSE } from './course.js';

const S = () => store.state();
export const ENDGAMES = [
  { id: 'e-q', t: 'Мат ферзём', lvl: 1, fen: '8/8/3k4/8/8/8/8/3QK3 w - - 0 1', goal: 'mate', max: 20, tip: 'Ферзь ходом коня от короля соперника сужает ему клетку. Не забывай подводить своего короля — и берегись пата!' },
  { id: 'e-rr', t: 'Мат двумя ладьями', lvl: 1, fen: '4k3/8/8/8/8/8/R7/1R2K3 w - - 0 1', goal: 'mate', max: 12, tip: '«Лесенка»: одна ладья отрезает горизонталь, другая даёт шах. Шагайте по очереди к краю.' },
  { id: 'e-r', t: 'Мат ладьёй', lvl: 2, fen: '8/8/4k3/8/8/8/8/R3K3 w - - 0 1', goal: 'mate', max: 30, tip: 'Ладья отрезает короля, твой король встаёт в оппозицию — тогда шах ладьёй толкает к краю.' },
  { id: 'e-p', t: 'Король и пешка: проведи в ферзи', lvl: 2, fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', max: 12, tip: 'Король впереди пешки на 6-й горизонтали — это выигрыш. Держи оппозицию и не дай пат.' },
  { id: 'e-sq', t: 'Правило квадрата: догони пешку', lvl: 2, fen: '8/8/1k6/8/p7/8/3K4/8 w - - 0 1', goal: 'hold', max: 14, tip: 'Мысленно нарисуй квадрат от пешки до поля превращения. Если король в квадрате — он успеет.' },
  { id: 'e-luc', t: 'Позиция Лусены (ладейный эндшпиль)', lvl: 3, fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', max: 20, tip: 'Отрежь короля, затем «построй мост»: ладья на 4-ю горизонталь, чтобы закрыться от шахов.' },
  { id: 'e-bb', t: 'Мат двумя слонами', lvl: 3, fen: '8/8/4k3/8/8/8/8/2B1KB2 w - - 0 1', goal: 'mate', max: 40, tip: 'Слоны рядом стоят «стеной». Гони короля в угол, король помогает. Это сложно — не сдавайся!' },
];

export function renderEndgames(v, { go } = {}) {
  const s = S(); s.eg = s.eg || {};
  const p = el(`<div class="page">
    <div class="row">${mascotSVG('teach', { size: 96 })}<div><h2>Эндшпили</h2><p class="muted" style="margin:6px 0 0">Играй против Stockfish с готовой позиции. Цель — мат, проход пешки или ничья. Каждую позицию стоит довести до автоматизма.</p></div></div>
    <div class="eg-list">${ENDGAMES.map(e => `<button class="eg ${s.eg[e.id] ? 'done' : ''}" data-e="${e.id}"><div class="eg-lv">${'★'.repeat(e.lvl)}${'☆'.repeat(3 - e.lvl)}</div><b>${e.t}</b><span>${e.goal === 'mate' ? 'Поставь мат' : e.goal === 'promote' ? 'Проведи пешку' : 'Удержи ничью'} · до ${e.max} ходов</span>${s.eg[e.id] ? `<i>✓ ${s.eg[e.id]}×</i>` : ''}</button>`).join('')}</div>
  </div>`);
  v.appendChild(p);
  p.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
    sfx.tap(); const e = ENDGAMES.find(x => x.id === b.dataset.e);
    openLesson({ title: e.t, mode: 'review', steps: [{ t: 'say', mood: 'teach', text: e.tip }, { t: 'play', q: e.goal === 'mate' ? 'Поставь мат' : e.goal === 'promote' ? 'Проведи пешку в ферзи' : 'Не дай пешке пройти', fen: e.fen, goal: e.goal, max: e.max }],
      onDone: (r) => { if (r.acc >= 50) { s.eg[e.id] = (s.eg[e.id] || 0) + 1; store.addXP(10); } store.save(); go && go('endgames'); } });
  });
}

export function trapSteps(n = 6) {
  const unit = COURSE.flatMap(m => m.units).find(u => u.id === 'u-og-traps');
  const all = unit ? unit.lessons.flatMap(l => l.steps.filter(x => x.t === 'opening')) : [];
  return all.sort(() => Math.random() - .5).slice(0, n);
}
export function openTraps(go) {
  const steps = trapSteps(); if (!steps.length) return toast('Ловушки не найдены');
  openLesson({ title: 'Дебютные ловушки', mode: 'review', steps: [{ t: 'say', mood: 'cool', text: 'Сыграй ловушку по памяти. Если забудешь ход — подскажу стрелкой. Помни: против сильного соперника ловушка может не сработать!' }, ...steps], onDone: () => go && go('practice') });
}
