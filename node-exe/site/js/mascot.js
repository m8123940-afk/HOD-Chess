// Хоп — главный персонаж ХОД. Оригинальный персонаж: пухлый зелёный шахматный конь.
// mood: happy | wave | think | sad | cheer | wow | sleep | proud | love | teach | cool
// Наряд Хопа (покупается в магазине) хранится в localStorage, чтобы не тянуть store сюда
export const HOP_OUTFITS = [['none', 'Без наряда', 0], ['scarf', 'Шарф', 60], ['bowtie', 'Бабочка', 60], ['cap', 'Кепка', 90], ['glasses', 'Очки', 90], ['wizard', 'Шляпа волшебника', 160], ['crown', 'Корона', 250], ['headphones', 'Наушники', 120], ['santa', 'Новогодний колпак', 140], ['grad', 'Шапка выпускника', 180], ['cowboy', 'Ковбойская шляпа', 160], ['flower', 'Цветок', 70], ['bandana', 'Бандана', 80], ['pirate', 'Пиратская повязка', 130], ['medal', 'Медаль чемпиона', 220], ['tie', 'Галстук', 90], ['beanie', 'Вязаная шапка', 100], ['halo', 'Нимб', 260], ['viking', 'Шлем викинга', 280], ['tophat', 'Цилиндр', 200], ['star', 'Звёздочки', 110], ['monocle', 'Монокль', 150]];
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

// «Кости» руки: плечо → предплечье → кисть. Каждая кость вращается вокруг своего сустава (CSS-анимация),
// поэтому движение плавное и цельное, без смены картинок.
function arm(C, { sx = 70, sy = 152, a1 = -60, a2 = -30, cls = '', hand = '' } = {}) {
  return `<g transform="translate(${sx} ${sy}) rotate(${a1})"><g class="m-bone ${cls}">
    <path d="M0 0 L0 -30" stroke="${C.bodyDark}" stroke-width="17" stroke-linecap="round"/><path d="M0 0 L0 -30" stroke="${C.body}" stroke-width="11" stroke-linecap="round"/>
    <g transform="translate(0 -30) rotate(${a2})"><g class="m-bone ${cls}-f">
      <path d="M0 0 L0 -26" stroke="${C.bodyDark}" stroke-width="15" stroke-linecap="round"/><path d="M0 0 L0 -26" stroke="${C.body}" stroke-width="9.5" stroke-linecap="round"/>
      <g transform="translate(0 -30)"><circle r="10" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3.5"/><path d="M-4 -6 q4 -4 8 0" stroke="${C.bodyDark}" stroke-width="2.5" fill="none" stroke-linecap="round"/>${hand}</g>
    </g></g></g></g>`;
}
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
  const trophy = `<g transform="translate(-15 -34)"><path d="M4 0 h22 v10 q0 12 -11 13 q-11 -1 -11 -13z" fill="#ffc800" stroke="#e5a500" stroke-width="2.5"/><path d="M4 4 h-6 q0 9 7 9 M26 4 h6 q0 9 -7 9" stroke="#e5a500" stroke-width="2.5" fill="none"/><rect x="11" y="22" width="8" height="6" fill="#e5a500"/><rect x="6" y="27" width="18" height="5" rx="2" fill="#ffc800" stroke="#e5a500" stroke-width="2"/></g>`;
  const pointer = `<path d="M0 0 L6 -44" stroke="#a5662f" stroke-width="5" stroke-linecap="round"/><circle cx="6" cy="-44" r="4.5" fill="#ff4b4b"/>`;
  const extra = {
    wave: arm(C, { a1: -62, a2: 50, cls: 'm-wave' }),
    cheer: arm(C, { a1: -40, a2: 30, cls: 'm-cheer' }),
    proud: arm(C, { a1: -45, a2: 35, cls: 'm-cheer', hand: trophy }),
    teach: arm(C, { a1: -80, a2: 45, cls: 'm-teach', hand: pointer }),
    think: arm(C, { sx: 92, sy: 168, a1: 70, a2: -40, cls: 'm-think' }) + `<g class="m-q"><circle cx="40" cy="44" r="16" fill="#fff" stroke="#e5e5e5" stroke-width="3"/><text x="40" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#1cb0f6" font-family="Nunito,sans-serif">?</text></g>`,
    sad: `<path class="m-tear" d="M92 102 q-5 10 0 14 q5 -4 0 -14z" fill="#84d8ff"/>`,
    love: `<g class="m-hearts" fill="#ff4b8b"><path d="M40 50 c-6 -10 -20 -2 -12 8 l12 12 l12 -12 c8 -10 -6 -18 -12 -8z"/><path d="M20 90 c-4 -7 -14 -1 -8 6 l8 8 l8 -8 c6 -7 -4 -13 -8 -6z" opacity=".7"/><path d="M178 40 c-4 -7 -14 -1 -8 6 l8 8 l8 -8 c6 -7 -4 -13 -8 -6z" opacity=".8"/></g>`,
    cool: `<g><path d="M82 76 h34 v8 q0 15 -17 15 q-17 0 -17 -15z M114 70 h32 v8 q0 14 -16 14 q-16 0 -16 -14z" fill="#1d1d1d"/><path d="M114 77 h2" stroke="#1d1d1d" stroke-width="4"/><path d="M88 80 h10" stroke="#fff" stroke-width="3" opacity=".6"/></g>`,
    sleep: `<g class="m-z" font-family="Nunito,sans-serif" font-weight="900" fill="#1cb0f6"><text x="150" y="40" font-size="22">z</text><text x="168" y="22" font-size="16">z</text></g>`
  }[mood] || '';
  const teachGlasses = mood === 'teach' ? `<g fill="none" stroke="#1d2b12" stroke-width="3.5"><circle cx="98" cy="86" r="16"/><circle cx="130" cy="80" r="16"/><path d="M113 84 q1 -3 3 -2"/></g>` : '';
  return `<svg class="mascot mascot-${mood} ${cls}" width="${size}" height="${size * 1.1}" viewBox="0 0 200 220" aria-hidden="true">
  <ellipse cx="100" cy="212" rx="70" ry="7" fill="rgba(0,0,0,.10)"/>
  <!-- подставка (неподвижная) -->
  <rect x="34" y="182" width="132" height="26" rx="13" fill="${C.base}"/>
  <rect x="34" y="180" width="132" height="20" rx="10" fill="${C.baseTop}"/>
  <g class="m-body">
    <rect x="48" y="172" width="104" height="16" rx="8" fill="${C.base}"/>
    <g class="m-mane" fill="${C.mane}">
      <circle cx="58" cy="70" r="20"/><circle cx="46" cy="98" r="19"/><circle cx="42" cy="128" r="18"/><circle cx="46" cy="156" r="17"/><circle cx="74" cy="48" r="16"/>
    </g>
    <g class="m-ear">
      <path d="M82 50 L78 14 Q80 8 86 12 L106 40 Z" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M86 40 L84 22 L98 38 Z" fill="${C.belly}"/>
    </g>
    <path d="M60 176 C52 140 54 110 64 86 C76 54 106 40 134 50 C160 58 178 84 186 108 C192 126 186 146 168 150 C152 154 140 146 128 140 C122 150 124 164 136 176 Z" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M78 176 C74 158 76 140 86 128 C96 140 112 152 128 156 C126 164 128 170 134 176 Z" fill="${C.belly}" opacity=".9"/>
    <g class="m-head">
      <path d="M132 108 C150 98 176 100 186 114 C192 126 188 144 170 148 C152 152 136 144 130 132 C126 122 126 114 132 108 Z" fill="${C.belly}"/>
      <ellipse cx="172" cy="114" rx="4" ry="3" fill="${C.bodyDark}"/>
      <ellipse cx="94" cy="112" rx="8" ry="5" fill="#ff9ab8" opacity=".75"/>
      <g class="m-face">${eyes}${brows}</g>
      <g class="m-mouth">${mouth}</g>
      ${teachGlasses}
      ${OUTFIT[outfit] ? OUTFIT[outfit](C) : ''}
    </g>
  </g>
  ${extra}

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
  headphones: () => `<path d="M84 76 Q96 22 150 40" stroke="#3c3c3c" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="74" y="70" width="18" height="28" rx="8" fill="#ff4b4b" stroke="#3c3c3c" stroke-width="3"/>`,
  santa: () => `<path d="M92 56 Q112 6 160 20 Q182 30 186 56 Q140 40 92 56Z" fill="#e03b3b"/><circle cx="188" cy="58" r="9" fill="#fff"/><path d="M88 58 Q130 40 168 50 L166 62 Q130 52 90 70Z" fill="#fff"/>`,
  grad: () => `<path d="M88 40 L128 24 L170 40 L128 56Z" fill="#1d1d1d"/><path d="M104 46 v12 q24 10 48 0 v-12" fill="#2b2b2b"/><path d="M170 40 v22" stroke="#ffc800" stroke-width="3"/><circle cx="170" cy="64" r="4" fill="#ffc800"/>`,
  cowboy: () => `<ellipse cx="128" cy="52" rx="52" ry="10" fill="#a0652d"/><path d="M104 50 Q104 20 128 22 Q152 20 152 50Z" fill="#b8763a"/><path d="M104 44 h48" stroke="#5a3515" stroke-width="5"/>`,
  flower: () => `<g transform="translate(100 40)"><g fill="#ff86d0">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="6" ry="10" transform="rotate(${a}) translate(0 -9)"/>`).join('')}</g><circle r="6" fill="#ffc800"/></g>`,
  bandana: () => `<path d="M80 62 Q124 36 172 56 L168 68 Q124 52 84 76Z" fill="#1cb0f6"/><g fill="#fff"><circle cx="110" cy="56" r="2.5"/><circle cx="132" cy="52" r="2.5"/><circle cx="152" cy="56" r="2.5"/></g><path d="M82 70 l-14 10 l6 4 l12 -8z" fill="#1899d6"/>`,
  pirate: () => `<path d="M84 66 L170 58" stroke="#1d1d1d" stroke-width="4"/><ellipse cx="130" cy="80" rx="15" ry="13" fill="#1d1d1d"/>`,
  medal: () => `<path d="M90 160 L100 182 L110 160" stroke="#1cb0f6" stroke-width="8" fill="none"/><circle cx="100" cy="186" r="10" fill="#ffc800" stroke="#e5a500" stroke-width="3"/><path d="M100 181 l1.6 3.4 3.6.4 -2.7 2.4 .8 3.6 -3.3 -1.9 -3.3 1.9 .8 -3.6 -2.7 -2.4 3.6 -.4z" fill="#fff"/>`,
  tie: () => `<path d="M96 160 h12 l-2 6 4 22 -8 8 -8 -8 4 -22z" fill="#ff4b4b" stroke="#c92f2f" stroke-width="2"/>`,
  beanie: () => `<path d="M88 58 Q96 18 130 18 Q166 20 170 56Q130 46 88 58Z" fill="#ff9600"/><path d="M86 56 Q130 42 172 54 L170 66 Q130 54 88 70Z" fill="#e08600"/><circle cx="130" cy="14" r="8" fill="#ffd27a"/>`,
  halo: () => `<ellipse class="m-halo" cx="126" cy="18" rx="30" ry="7" fill="none" stroke="#ffc800" stroke-width="5"/>`,
  viking: () => `<path d="M92 56 Q96 22 128 22 Q160 22 166 56Z" fill="#9aa5b1" stroke="#6b7682" stroke-width="3"/><path d="M92 50 q-20 -10 -18 -34 q10 18 24 22z M166 50 q20 -10 18 -34 q-10 18 -24 22z" fill="#fff4dc" stroke="#d9c79f" stroke-width="2"/><path d="M128 22 v34" stroke="#6b7682" stroke-width="3"/>`,
  tophat: () => `<rect x="104" y="4" width="46" height="44" rx="4" fill="#1d1d1d"/><rect x="104" y="36" width="46" height="7" fill="#ff4b4b"/><ellipse cx="127" cy="50" rx="38" ry="7" fill="#1d1d1d"/>`,
  star: () => `<g class="m-hearts" fill="#ffc800">${[[40, 40, 10], [176, 30, 8], [24, 100, 6]].map(([x, y, r]) => `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0 -10 L3 -3 L10 -3 L4 2 L6 10 L0 5 L-6 10 L-4 2 L-10 -3 L-3 -3Z"/>`).join('')}</g>`,
  monocle: () => `<circle cx="130" cy="80" r="16" fill="none" stroke="#e5a500" stroke-width="4"/><path d="M144 88 q6 30 -10 60" stroke="#e5a500" stroke-width="2" fill="none"/>`,
  scarf: () => `<path d="M58 160 Q96 176 134 158 L136 170 Q96 190 58 172Z" fill="#ff4b4b"/><path d="M72 170 l-6 30 l12 2 l4 -28z" fill="#e03b3b"/><path d="M68 164 v8M82 168 v8M96 170 v8M110 168 v8M124 164 v8" stroke="#fff" stroke-width="3" opacity=".55"/>`,
  bowtie: () => `<path d="M84 164 L100 172 L84 180Z M116 164 L100 172 L116 180Z" fill="#1cb0f6"/><circle cx="100" cy="172" r="5" fill="#1899d6"/>`,
  cap: () => `<g transform="translate(0 6)"><path d="M90 52 Q100 20 130 22 Q160 26 162 54 Q126 42 90 52Z" fill="#ff4b4b" stroke="#c92f2f" stroke-width="3" stroke-linejoin="round"/><path d="M150 50 Q176 48 186 60 Q168 64 150 58Z" fill="#d93636"/><circle cx="128" cy="22" r="4" fill="#c92f2f"/><path d="M110 28 q4 10 4 20" stroke="#fff" stroke-width="3" opacity=".35" fill="none"/></g>`,
  glasses: () => `<g fill="none" stroke="#1d1d1d" stroke-width="4"><circle cx="98" cy="86" r="16"/><circle cx="130" cy="80" r="16"/><path d="M113 84 l2 -2"/></g>`,
  wizard: () => `<path d="M104 50 L132 -8 L158 46Z" fill="#6a3fd1" stroke="#4b2a99" stroke-width="3" stroke-linejoin="round"/><path d="M90 54 Q128 38 170 50 Q172 58 164 60 Q128 50 96 62 Q86 60 90 54Z" fill="#4b2a99"/><g fill="#ffc800"><circle cx="134" cy="14" r="3"/><circle cx="126" cy="34" r="2.5"/><circle cx="144" cy="30" r="2"/></g>`,
  crown: () => `<g transform="translate(100 14) rotate(8) scale(.8)"><path d="M4 40 L0 6 L16 22 L30 0 L44 22 L60 6 L56 40Z" fill="#ffc800" stroke="#e5a500" stroke-width="3" stroke-linejoin="round"/><circle cx="30" cy="28" r="4" fill="#ff4b4b"/><circle cx="14" cy="32" r="3" fill="#1cb0f6"/><circle cx="46" cy="32" r="3" fill="#58cc02"/></g>`,
};
