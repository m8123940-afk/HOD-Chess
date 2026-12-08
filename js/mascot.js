// Хоп — главный персонаж ХОД. Оригинальный персонаж: пухлый зелёный шахматный конь.
// mood: happy | wave | think | sad | cheer | wow | sleep
export function mascotSVG(mood = 'happy', { size = 160, cls = '' } = {}) {
  const C = {
    body: '#58cc02', bodyDark: '#46a302', belly: '#d7ffb8', mane: '#2b7a0b',
    base: '#1f5f08', baseTop: '#2f8a0c', eye: '#fff', pupil: '#1d2b12', blush: '#ff7fa3'
  };
  const eyes = {
    happy: eyeOpen(0, 0), wave: eyeOpen(0, 0), think: eyeOpen(-5, -6), wow: eyeOpen(0, 0, 1.15),
    cheer: eyeArc(), sad: eyeOpen(-2, 5), sleep: eyeClosed()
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
    sleep: `<path d="M150 130 q6 4 14 0" stroke="${C.pupil}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  }[mood];
  const extra = {
    wave: `<g class="m-arm-wave"><path d="M52 150 q-26 -16 -24 -44" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="28" cy="104" r="11" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g>`,
    cheer: `<g class="m-arm-l"><path d="M54 146 q-24 -20 -20 -52" stroke="${C.bodyDark}" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="34" cy="92" r="11" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g>`,
    think: `<g><path d="M128 176 q16 -6 18 -26" stroke="${C.bodyDark}" stroke-width="15" fill="none" stroke-linecap="round"/><circle cx="146" cy="148" r="10" fill="${C.body}" stroke="${C.bodyDark}" stroke-width="3"/></g><g class="m-q"><circle cx="40" cy="44" r="16" fill="#fff" stroke="#e5e5e5" stroke-width="3"/><text x="40" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#1cb0f6" font-family="Nunito,sans-serif">?</text></g>`,
    sad: `<path class="m-tear" d="M90 104 q-5 10 0 14 q5 -4 0 -14z" fill="#84d8ff"/>`,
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
