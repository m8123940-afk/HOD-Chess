// Конструктор аватара (в стиле «собери персонажа»)
export const AV_OPTS = {
  bg: ['#ddf4ff', '#d7ffb8', '#ffe8b3', '#ffdfe0', '#f1e0ff', '#ffd6f0', '#c9f2ec', '#e5e5e5'],
  skin: ['#ffdcc1', '#f5c39c', '#e5a882', '#c98a5e', '#9c6440', '#6e4428'],
  hair: ['none', 'short', 'spiky', 'side', 'long', 'bun', 'curly', 'bob'],
  hairColor: ['#2b1d14', '#5a3825', '#a5662f', '#e0b05c', '#c7432f', '#8a8a8a', '#3b6fd6', '#e66fd2'],
  eyes: ['round', 'happy', 'big', 'wink', 'sleepy'],
  brows: ['normal', 'up', 'angry', 'none'],
  mouth: ['smile', 'grin', 'open', 'flat', 'tongue'],
  glasses: ['none', 'round', 'square', 'sun'],
  beard: ['none', 'mustache', 'stubble', 'beard'],
  shirt: ['tee', 'hoodie', 'collar', 'sweater'],
  shirtColor: ['#1cb0f6', '#58cc02', '#ff4b4b', '#ff9600', '#ce82ff', '#4b4b4b', '#ffffff', '#ffc800'],
  hat: ['none', 'cap', 'beanie', 'crown', 'headband'],
};
export const AV_DEFAULT = { bg: 0, skin: 1, hair: 1, hairColor: 0, eyes: 0, brows: 0, mouth: 0, glasses: 0, beard: 0, shirt: 0, shirtColor: 0, hat: 0 };
// Предметы, которые открываются кристаллами в магазине
export const AV_LOCKED = { hat: { crown: 300, headband: 80 }, glasses: { sun: 120 }, hairColor: { 6: 60, 7: 60 } };
const darken = (hex, k = .82) => { const n = parseInt(hex.slice(1), 16); const r = Math.round((n >> 16) * k), g = Math.round((n >> 8 & 255) * k), b = Math.round((n & 255) * k); return `rgb(${r},${g},${b})`; };

export function avatarSVG(a = AV_DEFAULT, size = 80) {
  a = { ...AV_DEFAULT, ...(a || {}) };
  const O = AV_OPTS, bg = O.bg[a.bg], skin = O.skin[a.skin], hc = O.hairColor[a.hairColor], sc = O.shirtColor[a.shirtColor];
  const hair = O.hair[a.hair], uid = 'av' + Math.random().toString(36).slice(2, 7);
  const ink = '#3c2a1e';
  // волосы сзади
  const back = { long: `<path d="M52 92 Q50 40 100 38 Q150 40 148 92 L152 160 Q100 176 48 160 Z" fill="${hc}"/>`, bob: `<path d="M54 96 Q52 42 100 40 Q148 42 146 96 L146 132 Q100 140 54 132 Z" fill="${hc}"/>`, bun: `<circle cx="100" cy="36" r="20" fill="${hc}"/>` }[hair] || '';
  const front = {
    none: '',
    short: `<path d="M58 88 Q56 44 100 42 Q144 44 142 88 Q132 66 100 64 Q70 64 58 88Z" fill="${hc}"/>`,
    spiky: `<path d="M58 90 L56 60 L70 66 L72 44 L86 56 L94 36 L104 54 L116 38 L120 58 L134 48 L132 66 L146 62 L142 90 Q130 68 100 66 Q70 66 58 90Z" fill="${hc}"/>`,
    side: `<path d="M58 92 Q54 42 104 42 Q146 44 142 86 Q120 74 102 62 Q90 78 58 92Z" fill="${hc}"/>`,
    long: `<path d="M56 96 Q54 44 100 42 Q146 44 144 96 Q140 66 100 62 Q62 64 56 96Z" fill="${hc}"/>`,
    bun: `<path d="M58 88 Q56 46 100 44 Q144 46 142 88 Q130 66 100 64 Q70 64 58 88Z" fill="${hc}"/>`,
    curly: `<g fill="${hc}">${[[62, 76], [70, 58], [86, 48], [104, 46], [122, 50], [136, 62], [142, 80], [76, 66], [118, 64], [96, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15"/>`).join('')}</g>`,
    bob: `<path d="M56 98 Q52 44 100 42 Q148 44 144 98 Q138 70 112 62 Q96 74 66 74 Q58 84 56 98Z" fill="${hc}"/>`,
  }[hair];
  const eyesY = 98;
  const eyes = {
    round: `<circle cx="84" cy="${eyesY}" r="5" fill="${ink}"/><circle cx="116" cy="${eyesY}" r="5" fill="${ink}"/><circle cx="86" cy="${eyesY - 2}" r="1.6" fill="#fff"/><circle cx="118" cy="${eyesY - 2}" r="1.6" fill="#fff"/>`,
    happy: `<path d="M77 ${eyesY + 2} q7 -9 14 0M109 ${eyesY + 2} q7 -9 14 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    big: `<ellipse cx="84" cy="${eyesY}" rx="8" ry="9" fill="#fff" stroke="${ink}" stroke-width="2"/><ellipse cx="116" cy="${eyesY}" rx="8" ry="9" fill="#fff" stroke="${ink}" stroke-width="2"/><circle cx="85" cy="${eyesY + 1}" r="4.5" fill="${ink}"/><circle cx="117" cy="${eyesY + 1}" r="4.5" fill="${ink}"/><circle cx="87" cy="${eyesY - 1}" r="1.5" fill="#fff"/><circle cx="119" cy="${eyesY - 1}" r="1.5" fill="#fff"/>`,
    wink: `<circle cx="84" cy="${eyesY}" r="5" fill="${ink}"/><path d="M109 ${eyesY} h14" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
    sleepy: `<path d="M77 ${eyesY} q7 6 14 0M109 ${eyesY} q7 6 14 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  }[O.eyes[a.eyes]];
  const brows = {
    normal: `<path d="M76 85 q8 -5 16 0M108 85 q8 -5 16 0" stroke="${darken(hc, .9)}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    up: `<path d="M76 81 q8 -8 16 -2M108 79 q8 -6 16 2" stroke="${darken(hc, .9)}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    angry: `<path d="M76 82 l16 5M124 82 l-16 5" stroke="${darken(hc, .9)}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    none: '',
  }[O.brows[a.brows]];
  const mouth = {
    smile: `<path d="M88 120 q12 10 24 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    grin: `<path d="M86 117 q14 16 28 0 z" fill="#7a1f2b"/><path d="M90 118 h20" stroke="#fff" stroke-width="4"/>`,
    open: `<ellipse cx="100" cy="122" rx="7" ry="8" fill="#7a1f2b"/>`,
    flat: `<path d="M90 121 h20" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
    tongue: `<path d="M86 117 q14 14 28 0 z" fill="#7a1f2b"/><ellipse cx="104" cy="125" rx="6" ry="5" fill="#ff7a8a"/>`,
  }[O.mouth[a.mouth]];
  const glasses = {
    none: '',
    round: `<g fill="none" stroke="#2a2a2a" stroke-width="3.5"><circle cx="84" cy="${eyesY}" r="12"/><circle cx="116" cy="${eyesY}" r="12"/><path d="M96 ${eyesY} h8M72 ${eyesY - 2} l-12 -4M128 ${eyesY - 2} l12 -4"/></g>`,
    square: `<g fill="none" stroke="#2a2a2a" stroke-width="3.5"><rect x="70" y="${eyesY - 10}" width="26" height="20" rx="5"/><rect x="104" y="${eyesY - 10}" width="26" height="20" rx="5"/><path d="M96 ${eyesY} h8M70 ${eyesY - 4} l-10 -3M130 ${eyesY - 4} l10 -3"/></g>`,
    sun: `<g><path d="M68 ${eyesY - 9} h30 v8 q0 12 -15 12 q-15 0 -15 -12z M102 ${eyesY - 9} h30 v8 q0 12 -15 12 q-15 0 -15 -12z" fill="#1d1d1d"/><path d="M98 ${eyesY - 6} h4" stroke="#1d1d1d" stroke-width="3"/><path d="M74 ${eyesY - 5} l8 0" stroke="#fff" stroke-width="2" opacity=".6"/></g>`,
  }[O.glasses[a.glasses]];
  const beard = {
    none: '',
    mustache: `<path d="M84 112 q8 -6 16 0 q8 -6 16 0 q-8 6 -16 2 q-8 4 -16 -2z" fill="${hc}"/>`,
    stubble: `<path d="M64 110 Q68 146 100 148 Q132 146 136 110 Q130 134 100 136 Q70 134 64 110Z" fill="${hc}" opacity=".35"/>`,
    beard: `<path d="M62 104 Q64 154 100 156 Q136 154 138 104 Q132 130 118 128 Q100 122 82 128 Q68 130 62 104Z" fill="${hc}"/><path d="M88 122 q12 8 24 0" stroke="#7a1f2b" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  }[O.beard[a.beard]];
  const shirtT = O.shirt[a.shirt];
  const body = `<path d="M30 200 Q34 160 72 150 L128 150 Q166 160 170 200Z" fill="${sc}"/>` +
    (shirtT === 'hoodie' ? `<path d="M64 152 Q100 186 136 152 L128 148 Q100 170 72 148Z" fill="${darken(sc)}"/><path d="M92 170 v20M108 170 v20" stroke="${darken(sc, .7)}" stroke-width="3" stroke-linecap="round"/>` :
      shirtT === 'collar' ? `<path d="M80 150 L100 172 L120 150 L112 146 L100 160 L88 146Z" fill="#fff"/><circle cx="100" cy="182" r="3" fill="${darken(sc, .6)}"/>` :
        shirtT === 'sweater' ? `<path d="M80 150 Q100 166 120 150" stroke="${darken(sc, .75)}" stroke-width="6" fill="none"/><path d="M40 182 h120" stroke="${darken(sc, .85)}" stroke-width="4" stroke-dasharray="6 6"/>` :
          `<path d="M84 150 Q100 162 116 150" stroke="${darken(sc, .75)}" stroke-width="4" fill="none"/>`);
  const hat = {
    none: '',
    cap: `<path d="M56 78 Q58 38 100 36 Q142 38 144 78 Z" fill="#ff4b4b"/><path d="M100 76 Q150 72 170 84 Q150 90 100 82Z" fill="#d93636"/><circle cx="100" cy="38" r="5" fill="#d93636"/>`,
    beanie: `<path d="M56 84 Q56 34 100 32 Q144 34 144 84 Z" fill="#1cb0f6"/><rect x="52" y="74" width="96" height="16" rx="8" fill="#1899d6"/><circle cx="100" cy="30" r="9" fill="#fff"/>`,
    crown: `<path d="M64 66 L60 30 L80 48 L100 24 L120 48 L140 30 L136 66Z" fill="#ffc800" stroke="#e5a500" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="52" r="5" fill="#ff4b4b"/><circle cx="78" cy="58" r="4" fill="#1cb0f6"/><circle cx="122" cy="58" r="4" fill="#58cc02"/>`,
    headband: `<path d="M58 78 Q100 60 142 78 L142 88 Q100 70 58 88Z" fill="#ff4b4b"/><path d="M140 80 l16 -8 l-4 14z" fill="#ff4b4b"/>`,
  }[O.hat[a.hat]];
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" class="avatar" aria-hidden="true"><defs><clipPath id="${uid}"><circle cx="100" cy="100" r="100"/></clipPath></defs>
  <g clip-path="url(#${uid})"><rect width="200" height="200" fill="${bg}"/>${back}${body}
  <rect x="86" y="128" width="28" height="26" rx="8" fill="${darken(skin, .9)}"/>
  <ellipse cx="58" cy="102" rx="9" ry="12" fill="${skin}"/><ellipse cx="142" cy="102" rx="9" ry="12" fill="${skin}"/>
  <ellipse cx="100" cy="96" rx="43" ry="48" fill="${skin}"/>
  <ellipse cx="74" cy="114" rx="7" ry="4" fill="#ff8fa3" opacity=".35"/><ellipse cx="126" cy="114" rx="7" ry="4" fill="#ff8fa3" opacity=".35"/>
  <path d="M98 104 q4 6 0 9" stroke="${darken(skin, .75)}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${beard}${mouth}${eyes}${brows}${front}${glasses}${hat}</g></svg>`;
}
