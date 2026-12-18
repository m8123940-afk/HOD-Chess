// Достижения как в Duolingo: у каждого несколько уровней, за новый уровень — кристаллы
import * as store from './store.js';
import { toast, confetti } from './ui.js';
import { sfx } from './sound.js';

const S = () => store.state();
export const ACH = [
  { id: 'fire', ic: '🔥', t: 'Огонь', d: 'Серия занятий подряд, дней', v: () => store.streak(), lv: [3, 7, 14, 30, 60, 100, 365] },
  { id: 'sage', ic: '🧠', t: 'Мудрец', d: 'Всего опыта', v: () => S().xp, lv: [100, 500, 1000, 2500, 5000, 10000, 25000] },
  { id: 'student', ic: '📚', t: 'Ученик', d: 'Пройдено уроков', v: () => S().stats.lessons, lv: [5, 15, 40, 80, 150, 250] },
  { id: 'sniper', ic: '🎯', t: 'Снайпер', d: 'Решено задач верно', v: () => S().stats.correct, lv: [10, 50, 150, 400, 1000, 2500] },
  { id: 'perfect', ic: '💎', t: 'Перфекционист', d: 'Уроков без ошибок', v: () => S().stats.perfect, lv: [1, 5, 20, 50, 100] },
  { id: 'tactic', ic: '⚔️', t: 'Тактик', d: 'Рейтинг задач', v: () => S().puzzleRating, lv: [800, 1000, 1200, 1400, 1600, 1800, 2000] },
  { id: 'winner', ic: '🏆', t: 'Победитель', d: 'Побед над Хопом', v: () => S().stats.wins, lv: [1, 5, 15, 40, 100] },
  { id: 'online', ic: '🌍', t: 'Боец онлайн', d: 'Онлайн-партий сыграно', v: () => S().stats.onlineGames || 0, lv: [1, 10, 30, 100, 300] },
  { id: 'champ', ic: '👑', t: 'Чемпион', d: 'Онлайн-побед', v: () => S().stats.onlineWins || 0, lv: [1, 5, 25, 75, 200] },
  { id: 'friend', ic: '🤝', t: 'Дружелюбный', d: 'Друзей добавлено', v: () => (S().friends || []).length, lv: [1, 3, 5, 10, 20] },
  { id: 'owl', ic: '🦉', t: 'Полуночник', d: 'Занятий после 22:00', v: () => S().stats.night || 0, lv: [1, 5, 20] },
  { id: 'lark', ic: '🌅', t: 'Ранняя пташка', d: 'Занятий до 8:00', v: () => S().stats.early || 0, lv: [1, 5, 20] },
];
export const GEMS_PER_LEVEL = [10, 20, 30, 50, 75, 100, 150];

export function levelOf(a) { const v = a.v(); let k = 0; while (k < a.lv.length && v >= a.lv[k]) k++; return { k, v, next: a.lv[k] ?? null, prev: a.lv[k - 1] ?? 0, max: k >= a.lv.length }; }

// Проверить новые уровни: вызывать после любых изменений состояния
let busy = false;
export function checkAchievements() {
  if (busy) return; busy = true;
  try {
    const s = S(); s.ach = s.ach || {}; const got = [];
    for (const a of ACH) { const { k } = levelOf(a); const was = s.ach[a.id] || 0; if (k > was) { s.ach[a.id] = k; if (was || s.achInit) got.push([a, k]); } }
    if (!s.achInit) { s.achInit = true; store.save(); return; } // первый запуск: не засыпаем старыми наградами
    if (got.length) {
      let gems = 0; got.forEach(([, k]) => gems += GEMS_PER_LEVEL[Math.min(k - 1, GEMS_PER_LEVEL.length - 1)]); s.gems += gems; store.save();
      const [a, k] = got[got.length - 1];
      setTimeout(() => { sfx.unlock(); confetti(60); toast(`${a.ic} Достижение «${a.t}» — уровень ${k}! +${gems} 💎`); }, 600);
    }
  } finally { busy = false; }
}
// отметка времени занятия (для «Полуночника» и «Ранней пташки»)
export function noteSession() { const h = new Date().getHours(), s = S(); s.stats.night = (s.stats.night || 0) + (h >= 22 || h < 4 ? 1 : 0); s.stats.early = (s.stats.early || 0) + (h >= 4 && h < 8 ? 1 : 0); }

export function achievementsHTML() {
  return `<div class="ach-grid">${ACH.map(a => { const L = levelOf(a); const pct = L.max ? 100 : Math.round((L.v - L.prev) / (L.next - L.prev) * 100);
    return `<div class="ach ${L.k ? '' : 'locked'}"><div class="ach-ic">${a.ic}<span>${L.k ? 'ур. ' + L.k : '—'}</span></div><div class="ach-b"><b>${a.t}</b><div class="muted">${a.d}: ${L.v}${L.max ? ' · максимум!' : ` из ${L.next}`}</div><div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div></div></div>`; }).join('')}</div>`;
}
