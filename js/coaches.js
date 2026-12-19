// Тренеры ХОД: оригинальные персонажи с костной анимацией (скелет: корпус → шея → голова, плечо → предплечье → кисть).
// Руки ставятся обратной кинематикой (IK) по точке, куда должна прийти кисть; поверх — дыхание, моргание, речь.
import * as store from './store.js';

const S = () => store.state();
const D = Math.PI / 180;
// ---------- внешность ----------
// все координаты — в системе viewBox 0 0 200 220 (по пояс)
const LOOKS = {
  max: { skin: '#f2c19e', skinD: '#d9a17c', hair: '#2b2118', cloth: '#ff7a1a', clothD: '#d95f05', eye: '#3a2a1e',
    hairBack: '', hairFront: '<path d="M60 86c-2-30 16-50 42-50 24 0 40 14 40 40-6-10-16-16-26-15 8 6 10 12 8 18-10-12-30-18-46-12 6 3 9 7 9 12-10-5-20 0-27 7z" fill="#2b2118"/><path d="M84 40c10-8 30-8 40 2-12-3-26-2-40-2z" fill="#4a3a2c"/>',
    extra: '<path d="M72 168c2 12 54 12 56 0" fill="none" stroke="#222" stroke-width="6" stroke-linecap="round"/><rect x="62" y="150" width="16" height="22" rx="7" fill="#333" transform="rotate(-18 70 161)"/><rect x="122" y="150" width="16" height="22" rx="7" fill="#333" transform="rotate(18 130 161)"/><circle cx="69" cy="160" r="3.5" fill="#58cc02"/>',
    chest: '<path d="M88 160l12 16 12-16" fill="none" stroke="#d95f05" stroke-width="4" stroke-linecap="round"/><circle cx="92" cy="184" r="2.5" fill="#fff"/><circle cx="108" cy="184" r="2.5" fill="#fff"/>',
    stubble: true, brows: '#2b2118' },
  irina: { skin: '#f7d6c2', skinD: '#e2b49a', hair: '#e8c66a', cloth: '#22346b', clothD: '#17244d', eye: '#3f6f9f',
    hairBack: '<path d="M54 100c-6-44 18-66 46-66s52 22 46 66c2 18-2 34-8 40H62c-6-6-10-22-8-40z" fill="#d9b04e"/>',
    hairFront: '<path d="M60 92c-2-34 18-52 40-52 26 0 42 18 40 48-14-22-34-30-58-28 4 4 4 8 2 12-8-4-16 4-24 20z" fill="#e8c66a"/><path d="M100 40c-14 2-24 10-28 22" fill="none" stroke="#f6dc94" stroke-width="3" stroke-linecap="round"/>',
    extra: '<circle cx="62" cy="116" r="3" fill="#cfe7ff"/><circle cx="138" cy="116" r="3" fill="#cfe7ff"/>',
    glasses: '<g fill="none" stroke="#2c3e50" stroke-width="2.2"><rect x="72" y="86" width="24" height="17" rx="6"/><rect x="104" y="86" width="24" height="17" rx="6"/><path d="M96 93h8M72 92l-9-2M128 92l9-2"/></g>',
    chest: '<path d="M80 152l20 30 20-30" fill="#fff"/><path d="M80 152l20 30-10 34M120 152l-20 30 10 34" fill="none" stroke="#17244d" stroke-width="3"/>',
    lips: '#c9636f', brows: '#b88f3a' },
  arkady: { skin: '#f0c8a8', skinD: '#d6a483', hair: '#eeeeee', cloth: '#8a5a33', clothD: '#6b4324', eye: '#4b3a2a',
    hairBack: '<path d="M58 104c-8-6-8-26 2-32l4 30zM142 104c8-6 8-26-2-32l-4 30z" fill="#e6e6e6"/>',
    hairFront: '<path d="M66 70c6-24 22-32 34-32s28 8 34 32c-10-10-22-14-34-14s-24 4-34 14z" fill="#f2c6a6"/><path d="M62 82c-2-8 2-14 6-16M138 82c2-8-2-14-6-16" stroke="#e6e6e6" stroke-width="7" stroke-linecap="round" fill="none"/>',
    mustache: '<path d="M78 116c8-8 16-8 22-3 6-5 14-5 22 3-6 4-14 5-22 0-8 5-16 4-22 0z" fill="#f4f4f4" stroke="#d5d5d5" stroke-width="1"/>',
    chest: '<path d="M88 152l12 10 12-10-12 14z" fill="#fff"/><path d="M90 166l10-6 10 6-10 6z" fill="#b3261e"/><path d="M84 168l16 52M116 168l-16 52" stroke="#6b4324" stroke-width="3"/><circle cx="100" cy="190" r="2.5" fill="#d9b779"/><circle cx="100" cy="205" r="2.5" fill="#d9b779"/>',
    bushy: true, brows: '#e0e0e0', wrinkles: true },
  timur: { skin: '#e0ad84', skinD: '#c48c62', hair: '#151515', cloth: '#2e9c4a', clothD: '#207a37', eye: '#2a1d14',
    hairBack: '', hairFront: '<g fill="#151515"><circle cx="68" cy="80" r="10"/><circle cx="132" cy="80" r="10"/><circle cx="66" cy="92" r="7"/><circle cx="134" cy="92" r="7"/><circle cx="80" cy="76" r="8"/><circle cx="120" cy="76" r="8"/></g>',
    hat: '<path d="M64 72c0-14 2-26 36-28 34 2 36 14 36 28z" fill="#1d1d1d"/><path d="M64 72h72" stroke="#111" stroke-width="3"/><g fill="#fff"><path d="M76 66c-2-8 4-14 8-12-4 3-5 7-3 12z"/><path d="M94 64c-2-9 5-15 9-12-4 3-6 8-4 12z"/><path d="M113 64c-2-9 5-15 9-12-4 3-6 8-4 12z"/></g><path d="M66 60q34-14 68 0" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 4"/>',
    chest: '<g transform="translate(86 168) scale(.6)" fill="#fff"><path d="M8 40h32l-3-6H11zM12 33c0-10 2-16 8-22-4-1-6-4-6-7 8 0 14 2 18 8 4 6 4 14 4 21z"/></g>', brows: '#151515' },
  kapa: { animal: true, skin: '#a8754a', skinD: '#8a5a33', cloth: '#5bb8ff', clothD: '#3b95d6', eye: '#1d140e', brows: '#6b4324' },
};
export const COACHES = [
  { id: 'hop', name: 'Хоп', role: 'Твой друг-конь', desc: 'Добрый и терпеливый. Объясняет просто.' },
  { id: 'max', name: 'Макс «Турбо»', role: 'Стример-блицор', desc: 'Громкий, весёлый, обожает жертвы и атаки на короля.' },
  { id: 'irina', name: 'Ирина Морозова', role: 'Чемпион-расчётчица', desc: 'Спокойная и точная. Говорит коротко и по делу.' },
  { id: 'arkady', name: 'Аркадий Петрович', role: 'Мастер старой школы', desc: 'Ворчливый мудрец с байками из шахматной истории.' },
  { id: 'timur', name: 'Тимур', role: 'Вундеркинд из Ташкента', desc: '16 лет, уверенный в себе, говорит на молодёжном.' },
  { id: 'kapa', name: 'Капа', role: 'Капибара-дзен', desc: 'Невозмутимая. Учит не паниковать за доской.' },
];
export const coachId = () => (S().settings && S().settings.coach) || 'hop';

function head(L) {
  if (L.animal) return `
    <ellipse cx="62" cy="58" rx="10" ry="9" fill="${L.skinD}"/><ellipse cx="138" cy="58" rx="10" ry="9" fill="${L.skinD}"/>
    <path d="M56 96c0-36 20-50 44-50s44 14 44 50c0 26-14 46-44 46S56 122 56 96z" fill="${L.skin}"/>
    <path d="M70 112c0-12 14-18 30-18s30 6 30 18c0 14-12 24-30 24s-30-10-30-24z" fill="#c4936a"/>
    <ellipse cx="91" cy="108" rx="4" ry="3" fill="#3b2516"/><ellipse cx="109" cy="108" rx="4" ry="3" fill="#3b2516"/>
    <circle cx="100" cy="40" r="11" fill="#ff9d2e"/><path d="M100 29c2-6 8-8 12-6-4 2-8 4-12 6z" fill="#58cc02"/>`;
  return `${L.hairBack || ''}
    <ellipse cx="61" cy="100" rx="8" ry="11" fill="${L.skinD}"/><ellipse cx="139" cy="100" rx="8" ry="11" fill="${L.skinD}"/>
    <path d="M62 92c0-32 16-50 38-50s38 18 38 50c0 30-16 50-38 50S62 122 62 92z" fill="${L.skin}"/>
    ${L.stubble ? '<path d="M70 112c6 22 22 30 30 30s24-8 30-30c-8 10-18 14-30 14s-22-4-30-14z" fill="#00000014"/>' : ''}
    <path d="M97 100c-3 8-4 12 3 13" fill="none" stroke="${L.skinD}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="78" cy="113" rx="7" ry="4" fill="#ff8a8a" opacity=".22"/><ellipse cx="122" cy="113" rx="7" ry="4" fill="#ff8a8a" opacity=".22"/>
    ${L.wrinkles ? '<path d="M70 82q8-3 14 0M116 82q8-3 14 0M74 124q-4 4-2 8M126 124q4 4 2 8" stroke="#00000022" stroke-width="1.6" fill="none"/>' : ''}
    ${L.hairFront || ''}${L.hat || ''}`;
}
function eyesSVG(L) {
  const y = L.animal ? 82 : 94, dx = L.animal ? 20 : 15;
  const one = (x) => `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${L.animal ? 4 : 5.5}" ry="${L.animal ? 4.2 : 6.2}" fill="${L.animal ? L.eye : '#fff'}"/>${L.animal ? `<circle cx="${x + 1.4}" cy="${y - 1.4}" r="1.3" fill="#fff"/>` : `<circle cx="${x}" cy="${y + .5}" r="3.6" fill="${L.eye}"/><circle cx="${x}" cy="${y + .5}" r="1.7" fill="#111"/><circle cx="${x + 1.3}" cy="${y - 1}" r="1.1" fill="#fff"/>`}</g>`;
  return `<g data-bone="eyes" data-ey="${y}">${one(100 - dx)}${one(100 + dx)}</g>`;
}
function browsSVG(L) {
  const y = L.animal ? 72 : 82, dx = L.animal ? 20 : 15, w = L.bushy ? 6 : 3.4;
  return `<g data-bone="browL"><path d="M${100 - dx - 9} ${y}q9-5 18 0" stroke="${L.brows}" stroke-width="${w}" stroke-linecap="round" fill="none"/></g><g data-bone="browR"><path d="M${100 + dx - 9} ${y}q9-5 18 0" stroke="${L.brows}" stroke-width="${w}" stroke-linecap="round" fill="none"/></g>`;
}
function mouthSVG(L) {
  const y = L.animal ? 120 : 122;
  return `<g data-bone="mouth" transform="translate(100 ${y})"><path data-m d="M-9 0q9 7 18 0" fill="none" stroke="${L.lips || '#7a3b2e'}" stroke-width="3" stroke-linecap="round"/></g>${L.mustache || ''}`;
}
const MOUTHS = { smile: 'M-9 0q9 7 18 0', open: 'M-8 -1q8 -3 16 0q-2 11 -8 11t-8 -11z', wide: 'M-11 -2q11 -3 22 0q-3 14 -11 14t-11 -14z', o: 'M-4 0a4 5 0 1 0 8 0a4 5 0 1 0 -8 0', frown: 'M-8 4q8 -6 16 0', flat: 'M-7 2h14' };
function arm(L, side) {
  const c = L.animal ? L.skin : L.cloth, cd = L.animal ? L.skinD : L.clothD, hand = L.animal ? L.skinD : L.skin;
  return `<g data-bone="upper${side}"><rect x="-11" y="-6" width="22" height="56" rx="11" fill="${c}" stroke="${cd}" stroke-width="2"/>
    <g data-bone="fore${side}" transform="translate(0 48)"><rect x="-9.5" y="-4" width="19" height="50" rx="9.5" fill="${c}" stroke="${cd}" stroke-width="2"/>
      <g transform="translate(0 50)"><path d="M-9 -6h18v10c0 8-4 12-9 12s-9-4-9-12z" fill="${hand}"/><path d="M${side === 'R' ? '-9' : '9'} 0q${side === 'R' ? '-7' : '7'} 2 ${side === 'R' ? '2' : '-2'} 9" stroke="${hand}" stroke-width="6" stroke-linecap="round" fill="none"/></g></g></g>`;
}
export function coachSVG(id, size = 120) {
  const L = LOOKS[id]; if (!L) return '';
  const torso = L.animal ? `<path d="M48 220c0-50 20-78 52-78s52 28 52 78z" fill="${L.skin}"/><path d="M70 220c4-30 14-46 30-46s26 16 30 46z" fill="#c4936a"/><path d="M60 160q40 18 80 0l-4 14q-36 14-72 0z" fill="${L.cloth}"/>`
    : `<path d="M34 220c0-46 22-70 66-70s66 24 66 70z" fill="${L.cloth}"/><path d="M34 220c0-46 22-70 66-70" fill="none" stroke="${L.clothD}" stroke-width="3"/>${L.chest || ''}`;
  return `<svg class="coach-rig" data-coach="${id}" viewBox="0 0 200 220" width="${size}" height="${size * 1.1}" aria-label="${(COACHES.find(c => c.id === id) || {}).name || ''}">
    <defs><clipPath id="cr-${id}"><rect width="200" height="220" rx="24"/></clipPath></defs><g clip-path="url(#cr-${id})">
    <g data-bone="root"><g data-bone="torso">${torso}
      <g data-bone="neck">${L.animal ? '' : `<rect x="89" y="128" width="22" height="30" rx="8" fill="${L.skinD}"/>`}
        <g data-bone="head">${head(L)}${eyesSVG(L)}${browsSVG(L)}${mouthSVG(L)}${L.glasses || ''}</g></g>
      ${L.extra || ''}
      <g data-bone="shL" transform="translate(${L.animal ? 56 : 44} 166)">${arm(L, 'L')}</g><g data-bone="shR" transform="translate(${L.animal ? 144 : 156} 166)">${arm(L, 'R')}</g>
    </g></g></g></svg>`;
}
// ---------- скелет и анимация ----------
const SH = { L: [44, 166], R: [156, 166] }, L1 = 48, L2 = 50;
// поза: кисти (точки в координатах рисунка) + наклоны + мимика
const POSES = {
  rest: { L: [36, 262], R: [164, 262], head: 0, torso: 0, brow: 0, mouth: 'smile', eyes: 1 },
  talk: { L: [36, 262], R: [164, 262], head: 3, torso: 0, brow: -1, mouth: 'open' },
  point: { L: [36, 262], R: [188, 92], head: -6, torso: -2, brow: -2, mouth: 'open' },
  explain: { L: [56, 196], R: [146, 190], head: 4, torso: 1, brow: -2, mouth: 'open' },
  cheer: { L: [26, 46], R: [174, 46], head: -4, torso: 0, brow: -4, mouth: 'wide', eyes: .4 },
  think: { L: [70, 210], R: [108, 136], head: 8, torso: 2, brow: 3, mouth: 'flat' },
  facepalm: { L: [36, 262], R: [100, 92], head: 12, torso: 3, brow: 4, mouth: 'frown' },
  shrug: { L: [24, 168], R: [176, 168], head: -5, torso: 0, brow: -5, mouth: 'flat' },
  wow: { L: [56, 128], R: [144, 128], head: -6, torso: -2, brow: -6, mouth: 'o', eyes: 1.2 },
  sad: { L: [40, 262], R: [160, 262], head: 10, torso: 3, brow: 5, mouth: 'frown', eyes: .7 },
  wave: { L: [36, 262], R: [178, 70], head: -4, torso: -1, brow: -3, mouth: 'wide' },
};
function ik(sh, t, side) {
  const dx = t[0] - sh[0], dy = t[1] - sh[1]; let d = Math.hypot(dx, dy); d = Math.max(8, Math.min(L1 + L2 - 0.5, d));
  const a = Math.atan2(dy, dx); const B = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const up = a + (side === 'R' ? -B : B); // локоть наружу
  const ex = sh[0] + Math.cos(up) * L1, ey = sh[1] + Math.sin(up) * L1;
  const fo = Math.atan2(sh[1] + Math.sin(a) * d - ey, sh[0] + Math.cos(a) * d - ex);
  return [up / D - 90, (fo - up) / D]; // кости нарисованы вниз (+y), поэтому −90°
}
const lerp = (a, b, k) => a + (b - a) * k; const ease = (k) => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
export class Rig {
  constructor(svg) {
    this.svg = svg; this.b = {}; svg.querySelectorAll('[data-bone]').forEach(g => { this.b[g.dataset.bone] = g; });
    this.mouthPath = svg.querySelector('[data-m]');
    this.sh = {}; for (const k of ['L', 'R']) { const m = (this.b['sh' + k].getAttribute('transform') || '').match(/translate\(([\d.]+) ([\d.]+)\)/); this.sh[k] = m ? [+m[1], +m[2]] : SH[k]; } this.cur = { ...POSES.rest }; this.from = { ...POSES.rest }; this.to = { ...POSES.rest };
    this.t0 = 0; this.dur = 1; this.talkUntil = 0; this.queue = []; this.blinkAt = performance.now() + 1500; this.alive = true;
    const loop = (now) => { if (!this.alive || !this.svg.isConnected) return; this.frame(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  pose(name, dur = 380) { const p = POSES[name] || POSES.rest; this.from = { ...this.cur }; this.to = { ...POSES.rest, ...p }; this.t0 = performance.now(); this.dur = dur; }
  // клип: последовательность поз [имя, длительность удержания]
  play(clip) { this.queue = clip.slice(); this.next(); }
  next() { if (this.timer) clearTimeout(this.timer); const s = this.queue.shift(); if (!s) return; this.pose(s[0], s[2] || 380); this.timer = setTimeout(() => this.next(), s[1]); }
  talk(ms) { this.talkUntil = performance.now() + ms; }
  frame(now) {
    const k = ease(Math.min(1, (now - this.t0) / this.dur)), f = this.from, t = this.to, c = this.cur;
    for (const s of ['L', 'R']) c[s] = [lerp(f[s][0], t[s][0], k), lerp(f[s][1], t[s][1], k)];
    for (const n of ['head', 'torso', 'brow']) c[n] = lerp(f[n] || 0, t[n] || 0, k);
    c.eyes = lerp(f.eyes ?? 1, t.eyes ?? 1, k); c.mouth = k > .5 ? t.mouth : f.mouth;
    const tt = now / 1000, breath = Math.sin(tt * 2.1);
    // корпус и дыхание
    this.b.torso.setAttribute('transform', `rotate(${c.torso + breath * .6} 100 220) translate(0 ${breath * .8})`);
    this.b.head.setAttribute('transform', `rotate(${c.head + Math.sin(tt * 1.3) * 1.5 + (now < this.talkUntil ? Math.sin(tt * 9) * 1.8 : 0)} 100 140)`);
    // руки — обратная кинематика + лёгкое покачивание
    for (const s of ['L', 'R']) {
      const sway = Math.sin(tt * 1.7 + (s === 'L' ? 0 : 1.4)) * 2, wav = s === 'R' && t.R && t.R[0] === POSES.wave.R[0] && t.R[1] === POSES.wave.R[1] ? Math.sin(tt * 10) * 10 : 0;
      const [a1, a2] = ik(this.sh[s], [c[s][0] + sway + wav, c[s][1] + sway * .5], s);
      this.b['sh' + s].setAttribute('transform', `translate(${this.sh[s][0]} ${this.sh[s][1] + breath * .8})`);
      this.b['upper' + s].setAttribute('transform', `rotate(${a1})`); this.b['fore' + s].setAttribute('transform', `translate(0 48) rotate(${a2})`);
    }
    // брови, глаза (моргание), рот (речь)
    const by = (+this.b.eyes.dataset.ey || 94) - 12, bx = this.b.eyes.dataset.ey === '82' ? 20 : 15; this.b.browL.setAttribute('transform', `translate(0 ${c.brow}) rotate(${c.brow * 1.2} ${100 - bx} ${by})`); this.b.browR.setAttribute('transform', `translate(0 ${c.brow}) rotate(${-c.brow * 1.2} ${100 + bx} ${by})`);
    if (now > this.blinkAt + 140) this.blinkAt = now + 2200 + Math.random() * 2600;
    const blink = now > this.blinkAt ? .1 : 1; const ey = +this.b.eyes.dataset.ey || 94; this.b.eyes.setAttribute('transform', `translate(0 ${ey * (1 - c.eyes * blink)}) scale(1 ${c.eyes * blink})`);
    let m = c.mouth || 'smile'; if (now < this.talkUntil) m = Math.sin(tt * 16) > 0 ? 'open' : (Math.sin(tt * 7) > 0 ? 'smile' : 'flat');
    if (this.mouthPath && this.mouthPath.dataset.cur !== m) { this.mouthPath.setAttribute('d', MOUTHS[m]); this.mouthPath.setAttribute('fill', ['open', 'wide', 'o'].includes(m) ? '#5a1f1f' : 'none'); this.mouthPath.dataset.cur = m; }
  }
  stop() { this.alive = false; }
}
// ---------- реплики: у каждого свой голос ----------
const LINES = {
  max: {
    hello: ['Йо! Макс на связи. Разбираем партию — без скучных лекций, обещаю!', 'Так-так-так, что у нас тут? Погнали смотреть!'],
    brilliant: ['ЧТО?! {m}!! Отдал фигуру — и всё работает! Клип в топ, без вариантов!', 'Нет, вы видели {m}?! Это не ход, это искусство. Я кричу!'],
    great: ['{m} — единственный ход, и ты его нашёл! Хладнокровно!', 'Вот это {m}! Всё остальное проигрывало, а ты — хоп, и спасся.'],
    best: ['{m} — движок кивает. Чисто!', 'Топ-ход. {m}. Без комментариев, просто красиво.', '{m}, лучший! Я бы сыграл так же. Ну, может быть.'],
    excellent: ['{m} — отлично, почти идеально.', 'Нормально-нормально, {m} — крепко.'],
    good: ['{m} — играбельно. Но можно было острее, ты же знаешь, я люблю острее.'],
    book: ['{m} — по теории. Дебют знаешь, уважаю.', 'Теория, теория… {m}. Скорее бы уже драка!'],
    inacc: ['Хм, {m}… Неточно. Лучше было {b}.', '{m}? Так себе. {b} давало больше огня.'],
    mistake: ['Ой-ой-ой, {m} — ошибка! Смотри: {b}.', 'Стоп-стоп! {m} отдаёт преимущество. Надо было {b}.'],
    miss: ['Соперник подарил шанс, а ты прошёл мимо! {b} забирало всё!', 'Подарок лежал на доске: {b}! А ты сыграл {m}…'],
    blunder: ['НЕЕЕТ! {m}?! Это зевок, друг. {b} — и всё было бы хорошо.', 'Я закрываю лицо руками. {m}… Ладно, учимся: {b}.'],
    oppBlunder: ['Соперник зевнул {m}! Наказывай, не жалей!', 'Ого, {m} у соперника — это подарок. Хватай!'],
    forced: ['{m} — единственный ход, тут без вариантов.'],
    mate: ['МАТ! Партия закрыта, чат взрывается!'],
    sumGood: ['Точность {a}%! Это уже уровень стрима. Красавчик!', '{a}% — ты сегодня в ударе!'],
    sumBad: ['{a}%… Бывает! Главное — разобрать зевки, и в следующий раз порвём.', 'Не наш день, {a}%. Смотри на красные значки — там все уроки.'],
  },
  irina: {
    hello: ['Здравствуй. Посмотрим партию спокойно, ход за ходом.', 'Начнём. Эмоции оставим на потом, сейчас — расчёт.'],
    brilliant: ['{m}. Жертва, и расчёт её оправдывает. Очень сильно.', '{m} — блестяще. Ты посчитал дальше, чем видно с первого взгляда.'],
    great: ['{m}. Единственный ход. Другие проигрывали.', 'Точно: {m}. Здесь нельзя было ошибиться — и ты не ошибся.'],
    best: ['{m}. Лучший ход.', 'Верно, {m}.', '{m} — именно так.'],
    excellent: ['{m}. Хорошо, разница с лучшим минимальна.'],
    good: ['{m} — допустимо. Точнее было {b}.'],
    book: ['{m} — теория.', 'Известная позиция. {m} по книге.'],
    inacc: ['{m} — неточность. {b} сильнее.', 'Небольшая потеря: {m}. Правильно — {b}.'],
    mistake: ['{m} — ошибка. Посчитай {b}: там преимущество.', 'Здесь нужен был {b}. После {m} позиция хуже.'],
    miss: ['Соперник ошибся, а ты не использовал: {b}.', 'Упущено. {b} выигрывало материал.'],
    blunder: ['{m} — зевок. Перед ходом проверяй, что атакует соперник. Было {b}.', 'Грубая ошибка: {m}. Ответ {b} держал позицию.'],
    oppBlunder: ['Соперник ошибся: {m}. Ищи, как наказать.'],
    forced: ['{m} — вынужденно.'],
    mate: ['Мат. Партия окончена.'],
    sumGood: ['Точность {a}%. Хорошая, ровная партия.', '{a}%. Так и продолжай.'],
    sumBad: ['Точность {a}%. Основные потери — в отмеченных ходах. Разберём их.', '{a}%. Ошибки исправимы: пройдись по красным значкам.'],
  },
  arkady: {
    hello: ['Ну-с, молодой человек, показывайте, что тут у вас натворилось.', 'Садись, садись. В моё время партии разбирали при свечах, а у вас — компьютер…'],
    brilliant: ['{m}! Ах, какая жертва! Такое раньше в журналах печатали.', 'Вот это по-нашему! {m} — смело и красиво, как в девятнадцатом веке.'],
    great: ['{m} — единственный ход. Голова у тебя варит, хвалю.', 'Нашёл {m}! Иные мастера здесь бы ошиблись.'],
    best: ['{m}. Правильно. Классика.', 'Так и надо: {m}.', '{m} — как в учебнике.'],
    excellent: ['{m} — добротно, по-хозяйски.'],
    good: ['{m}… Неплохо. Но старики сыграли бы {b}.'],
    book: ['{m} — это ещё Стейниц знал.', 'По теории, {m}. Дебют уважаешь — молодец.'],
    inacc: ['Эх, {m}… Не то. {b} — вот где правда.', 'Неточно, голубчик. {b} было лучше.'],
    mistake: ['{m}?! Ошибка. Помнишь правило: сначала думай, потом ходи. Было {b}.', 'Ай-яй-яй, {m}. Надо было {b}.'],
    miss: ['Соперник тебе всё отдал, а ты — {m}… Было {b}!', 'Шанс упущен. {b} — и партия решена.'],
    blunder: ['Ох… {m}. Зевок, как говорится, классический. Смотри: {b}.', 'Батюшки, {m}! Фигуру бросил. {b} спасало.'],
    oppBlunder: ['Соперник ошибся: {m}. Ну, наказывай, не стесняйся!'],
    forced: ['{m} — деваться некуда.'],
    mate: ['Мат! Вот это я понимаю — точка в партии.'],
    sumGood: ['{a}% — достойно! Ещё немного, и пойдёшь в мастера.', 'Точность {a}%. Хвалю, хвалю.'],
    sumBad: ['{a}%… Ничего. Все чемпионы зевали. Главное — разобраться.', 'Точность {a}%. Посиди над ошибками — это лучший учитель.'],
  },
  timur: {
    hello: ['Салам! Тимур тут. Ща разберём, где ты имба, а где кринж 😄', 'Йо, погнали смотреть партию!'],
    brilliant: ['{m}!! Бро, это легендарно! Жертва — и всё по фактам!', 'Ты серьёзно нашёл {m}?! Это 200 IQ, без шуток.'],
    great: ['{m} — единственный ход, и ты его выдал. Респект.', 'Чётко: {m}. Другие ходы — сразу минус.'],
    best: ['{m} — имба.', 'Топ, {m}. Сам бы так сыграл.', '{m} — база.'],
    excellent: ['{m} — норм, почти идеал.'],
    good: ['{m} — ок, но {b} был бы жёстче.'],
    book: ['{m} — по теории, ты подготовился.', 'Дебют выучил? {m} — оно.'],
    inacc: ['{m} — слегка мимо. {b} лучше.', 'Хм, {m} — не топ. Глянь {b}.'],
    mistake: ['{m} — ошибка, бро. Надо было {b}.', 'Ну такое… {m}. {b} было сильнее.'],
    miss: ['Соперник дал шанс, а ты не забрал! {b} — и победа.', 'Пропустил {b}! Такое надо брать.'],
    blunder: ['{m}?? Бро… это зевок. Было {b}.', 'Ой, {m} — это прям больно. {b} всё держал.'],
    oppBlunder: ['Соперник зевнул {m} — забирай!'],
    forced: ['{m} — без вариантов.'],
    mate: ['МАТ! GG!'],
    sumGood: ['{a}% — ты красавчик, реально.', 'Точность {a}%! Скоро и меня обыграешь.'],
    sumBad: ['{a}% — бывает. Разберём ошибки, и в следующий раз заберёшь.', '{a}%… Не грусти, смотри на красные ходы.'],
  },
  kapa: {
    hello: ['Привет. Я Капа. Никуда не спешим. Посмотрим партию.', 'Устраивайся поудобнее. Разбор — это спокойно.'],
    brilliant: ['{m}… Красиво. Как тёплая вода в источнике.', 'Жертва {m}. Спокойно отдал — и спокойно выиграл.'],
    great: ['{m}. Только этот ход. Ты не запаниковал. Хорошо.'],
    best: ['{m}. Лучший. Мм, приятно.', '{m}. Ровно то, что нужно.'],
    excellent: ['{m}. Хорошо.'],
    good: ['{m}. Неплохо. Но {b} — ещё спокойнее.'],
    book: ['{m}. Как в книге.'],
    inacc: ['{m}… Чуть-чуть мимо. {b}.'],
    mistake: ['{m}. Ошибка. Ничего страшного. Смотри: {b}.'],
    miss: ['Тут был подарок: {b}. Ничего, в следующий раз заметишь.'],
    blunder: ['{m}. Зевок. Вдох, выдох. Было {b}.', 'Бывает. {m} — зевок. Не паникуем: {b}.'],
    oppBlunder: ['Соперник ошибся: {m}. Не торопись, найди лучший ответ.'],
    forced: ['{m}. Другого не было.'],
    mate: ['Мат. Можно отдохнуть.'],
    sumGood: ['{a}%. Спокойная, хорошая партия.'],
    sumBad: ['{a}%. Ничего. Ошибки — это просто уроки.'],
  },
};
const GEST = { brilliant: 'cheer', great: 'wow', best: 'point', excellent: 'explain', good: 'explain', book: 'explain', inacc: 'think', mistake: 'shrug', miss: 'facepalm', blunder: 'facepalm', oppBlunder: 'point', forced: 'explain', mate: 'cheer', sumGood: 'cheer', sumBad: 'sad', hello: 'wave' };
const STYLE = { arkady: { mistake: 'facepalm', inacc: 'shrug' }, irina: { brilliant: 'wow', best: 'explain', blunder: 'think', mate: 'explain' }, kapa: { blunder: 'shrug', brilliant: 'explain', cheer: 'explain' }, max: { best: 'cheer', mistake: 'facepalm' } };
export function coachLine(id, ev, vars = {}) {
  const pool = (LINES[id] || {})[ev]; if (!pool) return null;
  const t = pool[Math.floor(Math.random() * pool.length)];
  return t.replace(/\{(\w)\}/g, (_, k) => `<b>${vars[k] ?? ''}</b>`);
}
export function coachGesture(id, ev) { return (STYLE[id] && STYLE[id][ev]) || GEST[ev] || 'talk'; }
// вставить тренера в элемент и вернуть «пульт»
export function mountCoach(box, id, size = 96) {
  box.innerHTML = coachSVG(id, size); const rig = new Rig(box.querySelector('svg'));
  return { rig, act(ev, ms = 2600) { const g = coachGesture(id, ev); rig.play([[g, ms], ['rest', 10, 600]]); rig.talk(Math.min(ms, 2200)); } };
}
