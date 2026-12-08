// Хоп — главный персонаж ХОД. Оригинальный персонаж: пухлый зелёный шахматный конь.
// mood: happy | wave | think | sad | cheer | wow | sleep | proud | love | teach | cool
// Наряд Хопа (покупается в магазине) хранится в localStorage, чтобы не тянуть store сюда
export const HOP_OUTFITS = [['none', 'Без наряда', 0], ['scarf', 'Шарф', 60], ['bowtie', 'Бабочка', 60], ['cap', 'Кепка', 90], ['glasses', 'Очки', 90], ['wizard', 'Шляпа волшебника', 160], ['crown', 'Корона', 250]];
// Цвета тренера (Хопа): выбираются в Профиле
export const HOP_COLORS = [
  ['green', 'Зелёный', { body: '#58cc02', bodyDark: '#46a302', belly: '#d7ffb8', mane: '#2b7a0b', base: '#1f5f08', baseTop: '#2f8a0c' }],
  ['blue', 'Синий', { body: '#1cb0f6', bodyDark: '#1899d6', belly: '#ddf4ff', mane: '#0b5f8a', base: '#084a6b', baseTop: '#0d6c9c' }],
  ['purple', 'Фиолетовый', { body: '#ce82ff', bodyDark: '#a568cc', belly: '#f4e3ff', mane: '#6b2f99', base: '#4b1f6e', baseTop: '#6a2f98' }],
  ['orange', 'Оранжевый', { body: '#ff9600', bodyDark: '#e08600', belly: '#ffe8c2', mane: '#a35200', base: '#7a3d00', baseTop: '#a35a00' }],
  ['pink', 'Розовый', { body: '#ff86d0', bodyDark: '#e06cb4', belly: '#ffe3f4', mane: '#a3337a', base: '#7a245b', baseTop: '#a3337a' }],
  ['red', 'Красный', { body: '#ff4b4b', bodyDark: '#e03b3b', belly: '#ffdfe0', mane: '#9c1c1c', base: '#701010', baseTop: '#9c1c1c' }],
  ['black', 'Чёрный', { body: '#4b4b4b', bodyDark: '#333', belly: '#d9d9d9', mane: '#111', base: '#111', baseTop: '#2a2a2a' }],
  ['gold', 'Золотой', { body: '#ffc800', bodyDark: '#e5a500', belly: '#fff4c2', mane: '#a87400', base: '#7a5400', baseTop: '#a87400' }],
];
export function hopColor() { try { return localStorage.getItem('hod_hop_color') || 'green'; } catch { return 'green'; } }
export function setHopColor(k) { try { localStorage.setItem('hod_hop_color', k); } catch {} }
export function hopOutfit() { try { return localStorage.getItem('hod_hop_outfit') || 'none'; } catch { return 'none'; } }
export function setHopOutfit(k) { try { localStorage.setItem('hod_hop_outfit', k); } catch {} }
export function mascotSVG(mood = 'happy', { size = 160, cls = '', outfit } = {}) {
  outfit = outfit || hopOutfit();
  const C = { ...(HOP_COLORS.find(x => x[0] === hopColor()) || HOP_COLORS[0])[2], eye: '#fff', pupil: '#1d2b12', blush: '#ff7fa3' };
  const eyes = {
    happy: eyeOpen(0, 0), wave: eyeOpen(0, 0), think: eyeOpen(-5, -6), wow: eyeOpen(0, 0, 1.15),
    cheer: eyeArc(), sad: eyeOpen(-2, 5), sleep: eyeClosed(), proud: eyeArc(), love: eyeHearts(), teach: eyeOpen(2, 0), cool: eyeOpen(0, 0)
  }[mood] || eyeOpen(0, 0);
  const brows = {
    think: `<path d="M86 66 q10 -8 20 -2" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M118 62 q10 -4 18 4" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    sad: `<path d="M86 66 q10 -2 18 -10" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M120 56 q8 6 18 10" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    wow: `<path d="M86 60 q10 -10 20 -4" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M118 56 q10 -8 20 2" stroke="${C.mane}" stroke-width="5" fill="none" stroke-linecap="round"/>`
  }[mood] || '';
  const mouth = {
    happy: `<path d="M146 128 q10 12 24 2" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    wave: `<path d="M146 128 q10 12 24 2" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    cheer: `<path d="M142 124 q14 22 32 2 z" fill="#7a1f2b"/><path d="M150 132 q8 6 16 0" fill="#ff7a8a"/>`,
    wow: `<ellipse cx="158" cy="132" rx="7" ry="9" fill="#7a1f2b"/>`,
    think: `<path d="M148 132 q8 -4 20 0" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    sad: `<path d="M146 136 q11 -10 24 0" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    sleep: `<path d="M150 130 q6 4 14 0" stroke="${C.pupil}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    proud: `<path d="M144 126 q12 16 28 2" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    love: `<path d="M142 124 q14 18 32 2 z" fill="#7a1f2b"/>`,
    teach: `<path d="M146 128 q10 10 24 2" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    cool: `<path d="M148 130 q10 6 22 -4" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
  }[mood] || `<path d="M146 128 q10 12 24 2" stroke="${C.pupil}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  const extra = {
    wave: `<g class="m-arm-wave"><path d="M52 150 q-26 -16 -24 -44" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="28" cy="104" r="11" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g>`,
    cheer: `<g class="m-arm-l"><path d="M54 146 q-24 -20 -20 -52" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="34" cy="92" r="11" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g>`,
    think: `<g><path d="M128 176 q16 -6 18 -26" stroke="${C.bodyDark}" stroke-width="15" fill="none" stroke-linecap="round"/><circle cx="146" cy="148" r="10" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g><g class="m-q"><circle cx="40" cy="44" r="16" fill="#fff" stroke="#e5e5e5" stroke-width="3"/><text x="40" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#1cb0f6" font-family="Nunito,sans-serif">?</text></g>`,
    sad: `<path class="m-tear" d="M90 104 q-5 10 0 14 q5 -4 0 -14z" fill="#84d8ff"/>`,
    proud: `<g class="m-arm-l"><path d="M54 146 q-24 -16 -22 -46" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/></g><g class="m-trophy" transform="translate(8 58)"><path d="M10 0 h30 v14 q0 16 -15 18 q-15 -2 -15 -18z" fill="#ffc800" stroke="#e5a500" stroke-width="3"/><path d="M10 6 h-8 q0 12 10 12 M40 6 h8 q0 12 -10 12" stroke="#e5a500" stroke-width="3" fill="none"/><rect x="19" y="32" width="12" height="8" fill="#e5a500"/><rect x="12" y="40" width="26" height="7" rx="3" fill="#ffc800" stroke="#e5a500" stroke-width="2"/></g>`,
    love: `<g class="m-hearts" fill="#ff4b8b"><path d="M40 50 c-6 -10 -20 -2 -12 8 l12 12 l12 -12 c8 -10 -6 -18 -12 -8z"/><path d="M20 90 c-4 -7 -14 -1 -8 6 l8 8 l8 -8 c6 -7 -4 -13 -8 -6z" opacity=".7"/><path d="M178 40 c-4 -7 -14 -1 -8 6 l8 8 l8 -8 c6 -7 -4 -13 -8 -6z" opacity=".8"/></g>`,
    teach: `<g><path d="M54 146 q-28 -4 -40 -30" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/><path class="m-pointer" d="M16 118 L10 70" stroke="#a5662f" stroke-width="6" stroke-linecap="round"/><circle cx="10" cy="70" r="5" fill="#ff4b4b"/></g><g fill="none" stroke="#1d2b12" stroke-width="3.5"><circle cx="98" cy="86" r="17"/><circle cx="130" cy="80" r="17"/><path d="M115 84 h-0"/></g>`,
    cool: `<g><path d="M80 78 h38 v8 q0 16 -19 16 q-19 0 -19 -16z M114 72 h36 v8 q0 15 -18 15 q-18 0 -18 -15z" fill="#1d1d1d"/><path d="M118 80 l-4 0" stroke="#1d1d1d" stroke-width="4"/><path d="M88 82 h10" stroke="#fff" stroke-width="3" opacity=".6"/></g>`,
    sleep: `<g class="m-z" font-family="Nunito,sans-serif" font-weight="900" fill="#1cb0f6"><text x="150" y="40" font-size="22">z</text><text x="168" y="22" font-size="16">z</text></g>`
  }[mood] || '';
  return `<svg class="mascot mascot-${mood} ${cls}" width="${size}" height="${size * 1.1}" viewBox="0 0 200 220" aria-hidden="true">
  <ellipse cx="100" cy="212" rx="70" ry="7" fill="rgba(0,0,0,.10)"/>
  <g class="m-body">
    <!-- подставка как у шахматной фигуры -->
    <rect x="34" y="182" width="132" height="26" rx="13" fill="${C.base}"/>
    <rect x="34" y="180" width="132" height="20" rx="10" fill="${C.baseTop}"/>
    <rect x="48" y="172" width="104" height="16" rx="8" fill="${C.base}"/>
    <!-- грива -->
    <g fill="${C.mane}">
      <circle cx="58" cy="70" r="20"/><circle cx="46" cy="98" r="19"/><circle cx="42" cy="128" r="18"/><circle cx="46" cy="156" r="17"/><circle cx="74" cy="48" r="16"/>
    </g>
    <!-- уши -->
    <path d="M82 50 L78 14 Q80 8 86 12 L106 40 Z" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M86 40 L84 22 L98 38 Z" fill="${C.belly}"/>
    <!-- голова и шея -->
    <path d="M60 176 C52 140 54 110 64 86 C76 54 106 40 134 50 C160 58 178 84 186 108 C192 126 186 146 168 150 C152 154 140 146 128 140 C122 150 124 164 136 176 Z" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="4" stroke-linejoin="round"/>
    <!-- морда -->
    <path d="M132 108 C150 98 176 100 186 114 C192 126 188 144 170 148 C152 152 136 144 130 132 C126 122 126 114 132 108 Z" fill="${C.belly}"/>
    <ellipse cx="170" cy="114" rx="4" ry="3" fill="${C.bodyDark}"/>
    <!-- живот -->
    <path d="M78 176 C74 158 76 140 86 128 C96 140 112 152 128 156 C126 164 128 170 134 176 Z" fill="${C.belly}" opacity=".9"/>
    <!-- щёки -->
    <ellipse cx="96" cy="118" rx="9" ry="6" fill="${C.blush}" opacity=".7"/>
    ${eyes}
    ${brows}
    ${mouth}
  </g>
  ${extra}
  ${OUTFIT[outfit] ? OUTFIT[outfit](C) : ''}
</svg>`;
}
function eyeOpen(dx, dy, s = 1) {
  const e = (cx, cy) => `<g class="m-eye"><ellipse cx="${cx}" cy="${cy}" rx="${13 * s}" ry="${16 * s}" fill="#fff" stroke="#2b7a0b" stroke-width="2.5"/>
    <circle class="m-pupil" cx="${cx + 3 + dx}" cy="${cy + 2 + dy}" r="${7.5 * s}" fill="#1d2b12"/><circle cx="${cx + 6 + dx}" cy="${cy - 2 + dy}" r="${2.8 * s}" fill="#fff"/></g>`;
  return e(98, 86) + e(130, 80);
}
function eyeArc() {
  return `<path d="M86 88 q12 -16 24 0" stroke="#1d2b12" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M118 82 q12 -16 24 0" stroke="#1d2b12" stroke-width="5" fill="none" stroke-linecap="round"/>`;
}
function eyeClosed() {
  return `<path d="M86 88 q12 8 24 0" stroke="#1d2b12" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M118 82 q12 8 24 0" stroke="#1d2b12" stroke-width="5" fill="none" stroke-linecap="round"/>`;
}

function eyeHearts() {
  const h = (x, y) => `<path d="M${x} ${y + 6} c-10 -8 -14 -18 -6 -22 c4 -2 6 0 6 3 c0 -3 2 -5 6 -3 c8 4 4 14 -6 22z" fill="#ff4b8b"/>`;
  return h(98, 82) + h(130, 76);
}
const OUTFIT = {
  scarf: () => `<path d="M58 160 Q96 176 134 158 L136 170 Q96 190 58 172Z" fill="#ff4b4b"/><path d="M72 170 l-6 30 l12 2 l4 -28z" fill="#e03b3b"/><path d="M68 164 v8M82 168 v8M96 170 v8M110 168 v8M124 164 v8" stroke="#fff" stroke-width="3" opacity=".55"/>`,
  bowtie: () => `<path d="M84 164 L100 172 L84 180Z M116 164 L100 172 L116 180Z" fill="#1cb0f6"/><circle cx="100" cy="172" r="5" fill="#1899d6"/>`,
  cap: () => `<path d="M96 52 Q104 22 140 28 Q168 36 166 62 Q130 46 96 52Z" fill="#ff4b4b"/><path d="M160 58 Q186 56 196 70 Q176 72 158 66Z" fill="#d93636"/><circle cx="136" cy="28" r="4" fill="#d93636"/>`,
  glasses: () => `<g fill="none" stroke="#1d1d1d" stroke-width="4"><circle cx="98" cy="86" r="16"/><circle cx="130" cy="80" r="16"/><path d="M113 84 l2 -2"/></g>`,
  wizard: () => `<path d="M92 54 Q130 34 170 50 L164 60 Q130 46 96 64Z" fill="#4b2a99"/><path d="M104 56 L146 -6 L160 46Z" fill="#6a3fd1"/><g fill="#ffc800"><circle cx="140" cy="22" r="3"/><circle cx="132" cy="40" r="2.5"/><circle cx="148" cy="34" r="2"/></g>`,
  crown: () => `<g transform="translate(104 8) rotate(10)"><path d="M4 40 L0 6 L16 22 L30 0 L44 22 L60 6 L56 40Z" fill="#ffc800" stroke="#e5a500" stroke-width="3" stroke-linejoin="round"/><circle cx="30" cy="28" r="4" fill="#ff4b4b"/><circle cx="14" cy="32" r="3" fill="#1cb0f6"/><circle cx="46" cy="32" r="3" fill="#58cc02"/></g>`,
};
