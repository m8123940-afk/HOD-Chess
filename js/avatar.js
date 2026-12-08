// Конструктор аватара (в стиле «собери персонажа»)
export const AV_OPTS = {
  bg: ['#ddf4ff', '#d7ffb8', '#ffe8b3', '#ffdfe0', '#f1e0ff', '#ffd6f0', '#c9f2ec', '#e5e5e5', 'chess', 'sunset', 'night', 'board'],
  skin: ['#ffdcc1', '#f5c39c', '#e5a882', '#c98a5e', '#9c6440', '#6e4428', '#fbe7d6', '#b5794d'],
  face: ['oval', 'round', 'square', 'heart'],
  hair: ['none', 'short', 'spiky', 'side', 'long', 'bun', 'curly', 'bob', 'afro', 'mohawk', 'ponytail', 'braids', 'wavy', 'buzz'],
  hairColor: ['#2b1d14', '#5a3825', '#a5662f', '#e0b05c', '#c7432f', '#8a8a8a', '#3b6fd6', '#e66fd2'],
  eyes: ['round', 'happy', 'big', 'wink', 'sleepy', 'lashes', 'focus', 'stars'],
  eyeColor: ['#3c2a1e', '#2f6fd6', '#3c9a3c', '#6b7280', '#8a4b1f'],
  brows: ['normal', 'up', 'angry', 'none'],
  mouth: ['smile', 'grin', 'open', 'flat', 'tongue', 'smirk', 'wow', 'teeth'],
  details: ['none', 'freckles', 'blush', 'mole', 'bandage'],
  earrings: ['none', 'studs', 'hoops', 'pearl'],
  glasses: ['none', 'round', 'square', 'sun', 'monocle', 'star'],
  beard: ['none', 'mustache', 'stubble', 'beard'],
  shirt: ['tee', 'hoodie', 'collar', 'sweater', 'chess', 'jacket', 'striped', 'suit'],
  shirtColor: ['#1cb0f6', '#58cc02', '#ff4b4b', '#ff9600', '#ce82ff', '#4b4b4b', '#ffffff', '#ffc800', '#1f3a68', '#0f9d8a'],
  extra: ['none', 'headphones', 'bowtie', 'medal', 'scarf', 'pawn'],
  hat: ['none', 'cap', 'beanie', 'crown', 'headband', 'wizard', 'knight', 'bow', 'chef'],
};
export const AV_DEFAULT = { bg: 0, skin: 1, face: 0, hair: 1, hairColor: 0, eyes: 0, eyeColor: 0, brows: 0, mouth: 0, details: 0, earrings: 0, glasses: 0, beard: 0, shirt: 0, shirtColor: 0, extra: 0, hat: 0 };
// Предметы, которые открываются кристаллами в магазине
export const AV_LOCKED = { hat: { crown: 300, headband: 80, wizard: 250, knight: 350, chef: 120 }, glasses: { sun: 120, monocle: 150, star: 100 }, hairColor: { 6: 60, 7: 60 }, extra: { medal: 200, pawn: 150, headphones: 120 }, bg: { chess: 80, sunset: 80, night: 80, board: 120 }, shirt: { suit: 180, chess: 100 } };
const darken = (hex, k = .82) => { const n = parseInt(hex.slice(1), 16); const r = Math.round((n >> 16) * k), g = Math.round((n >> 8 & 255) * k), b = Math.round((n & 255) * k); return `rgb(${r},${g},${b})`; };

export function avatarSVG(a = AV_DEFAULT, size = 80) {
  a = { ...AV_DEFAULT, ...(a || {}) };
  const O = AV_OPTS, pick = (k) => O[k][a[k]] ?? O[k][0];
  const bgV = pick('bg'), skin = pick('skin'), hc = pick('hairColor'), sc = pick('shirtColor'), ec = pick('eyeColor');
  const hair = pick('hair'), uid = 'av' + Math.random().toString(36).slice(2, 7);
  const lite = size < 64; // маленький аватар: без мелких деталей, чтобы не было «каши»
  const ink = '#3c2a1e', skinD = darken(skin, .86);
  // фон
  const bgSolid = { chess: '#dfe8c8', sunset: '#ffb0a0', night: '#2b376b', board: '#d2ab82' };
  const bg = lite ? `<rect width="200" height="200" fill="${bgV[0] === '#' ? bgV : bgSolid[bgV]}"/>` : bgV[0] === '#' ? `<rect width="200" height="200" fill="${bgV}"/><circle cx="100" cy="230" r="150" fill="#fff" opacity=".25"/>` : {
    chess: `<rect width="200" height="200" fill="#eeeed2"/><g fill="#b9cf8f">${Array.from({ length: 64 }, (_, k) => (k % 8 + (k >> 3)) % 2 ? `<rect x="${k % 8 * 25}" y="${(k >> 3) * 25}" width="25" height="25"/>` : '').join('')}</g><rect width="200" height="200" fill="#fff" opacity=".35"/>`,
    sunset: `<defs><linearGradient id="${uid}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset=".6" stop-color="#ff7aa8"/><stop offset="1" stop-color="#ce82ff"/></linearGradient></defs><rect width="200" height="200" fill="url(#${uid}s)"/><circle cx="150" cy="60" r="22" fill="#fff3b0" opacity=".9"/>`,
    night: `<rect width="200" height="200" fill="#1f2a5a"/><g fill="#fff">${[[30, 30], [160, 40], [60, 70], [140, 90], [20, 120], [180, 140], [100, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2"/>`).join('')}</g><circle cx="160" cy="44" r="14" fill="#fff3b0"/><circle cx="166" cy="40" r="12" fill="#1f2a5a"/>`,
    board: `<rect width="200" height="200" fill="#b58863"/><g fill="#f0d9b5">${Array.from({ length: 16 }, (_, k) => (k % 4 + (k >> 2)) % 2 ? '' : `<rect x="${k % 4 * 50}" y="${(k >> 2) * 50}" width="50" height="50"/>`).join('')}</g><rect width="200" height="200" fill="#000" opacity=".08"/>`,
  }[bgV];
  // форма лица
  const faceSh = { oval: `<ellipse cx="100" cy="96" rx="43" ry="48"/>`, round: `<circle cx="100" cy="98" r="46"/>`, square: `<rect x="56" y="50" width="88" height="94" rx="30"/>`, heart: `<path d="M57 86 Q58 48 100 48 Q142 48 143 86 Q142 120 118 138 Q106 147 100 147 Q94 147 82 138 Q58 120 57 86Z"/>` }[pick('face')];
  const back = {
    long: `<path d="M52 92 Q50 40 100 38 Q150 40 148 92 L152 160 Q100 176 48 160 Z" fill="${hc}"/>`,
    bob: `<path d="M54 96 Q52 42 100 40 Q148 42 146 96 L146 132 Q100 140 54 132 Z" fill="${hc}"/>`,
    bun: `<circle cx="100" cy="36" r="20" fill="${hc}"/>`,
    afro: `<g fill="${hc}">${[[60, 60], [80, 40], [100, 34], [120, 40], [140, 60], [150, 86], [50, 86], [54, 112], [146, 112]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="26"/>`).join('')}</g>`,
    ponytail: `<path d="M136 70 Q176 80 168 140 Q160 150 152 140 Q160 100 132 86Z" fill="${hc}"/>`,
    braids: `<g fill="${hc}"><path d="M54 90 Q48 130 56 170 L68 170 Q62 130 66 92Z"/><path d="M146 90 Q152 130 144 170 L132 170 Q138 130 134 92Z"/>${[110, 130, 150].map(y => `<circle cx="61" cy="${y}" r="7"/><circle cx="139" cy="${y}" r="7"/>`).join('')}</g>`,
    wavy: `<path d="M50 96 Q48 40 100 38 Q152 40 150 96 Q156 116 146 134 Q152 150 140 160 Q100 170 60 160 Q48 150 54 134 Q44 116 50 96Z" fill="${hc}"/>`,
  }[hair] || '';
  const front = {
    none: '', buzz: `<path d="M58 84 Q58 48 100 46 Q142 48 142 84 Q130 70 100 68 Q70 70 58 84Z" fill="${hc}" opacity=".55"/>`,
    short: `<path d="M58 88 Q56 44 100 42 Q144 44 142 88 Q132 66 100 64 Q70 64 58 88Z" fill="${hc}"/>`,
    spiky: `<path d="M58 90 L56 60 L70 66 L72 44 L86 56 L94 36 L104 54 L116 38 L120 58 L134 48 L132 66 L146 62 L142 90 Q130 68 100 66 Q70 66 58 90Z" fill="${hc}"/>`,
    side: `<path d="M58 92 Q54 42 104 42 Q146 44 142 86 Q120 74 102 62 Q90 78 58 92Z" fill="${hc}"/>`,
    long: `<path d="M56 96 Q54 44 100 42 Q146 44 144 96 Q140 66 100 62 Q62 64 56 96Z" fill="${hc}"/>`,
    bun: `<path d="M58 88 Q56 46 100 44 Q144 46 142 88 Q130 66 100 64 Q70 64 58 88Z" fill="${hc}"/>`,
    curly: `<g fill="${hc}">${[[62, 76], [70, 58], [86, 48], [104, 46], [122, 50], [136, 62], [142, 80], [76, 66], [118, 64], [96, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15"/>`).join('')}</g>`,
    bob: `<path d="M56 98 Q52 44 100 42 Q148 44 144 98 Q138 70 112 62 Q96 74 66 74 Q58 84 56 98Z" fill="${hc}"/>`,
    afro: `<path d="M60 84 Q70 60 100 60 Q130 60 140 84 Q140 56 100 52 Q60 56 60 84Z" fill="${hc}"/>`,
    mohawk: `<path d="M88 70 L84 30 L96 40 L100 18 L106 40 L118 30 L112 70 Q100 64 88 70Z" fill="${hc}"/><path d="M58 84 Q60 60 86 66 M142 84 Q140 60 114 66" stroke="${hc}" stroke-width="6" opacity=".45" fill="none"/>`,
    ponytail: `<path d="M58 88 Q56 44 100 42 Q144 44 142 88 Q134 62 100 60 Q68 62 58 88Z" fill="${hc}"/><circle cx="138" cy="76" r="6" fill="#ff4b4b"/>`,
    braids: `<path d="M58 90 Q56 44 100 42 Q144 44 142 90 Q132 64 100 60 Q68 64 58 90Z" fill="${hc}"/><path d="M100 44 v20" stroke="${darken(hc, .7)}" stroke-width="3"/>`,
    wavy: `<path d="M56 94 Q52 44 100 42 Q148 44 144 94 Q138 74 126 66 Q114 76 100 66 Q86 76 74 66 Q62 74 56 94Z" fill="${hc}"/>`,
  }[hair] || '';
  const hl = hair !== 'none' && hair !== 'buzz' ? `<path d="M76 56 Q96 46 118 52" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".25"/>` : '';
  const eyesY = 98;
  const pup = (x) => lite ? `<circle cx="${x}" cy="${eyesY}" r="7" fill="#1a1410"/><circle cx="${x + 2.5}" cy="${eyesY - 2.5}" r="2.4" fill="#fff"/>` : `<circle cx="${x}" cy="${eyesY}" r="5.4" fill="${ec}"/><circle cx="${x}" cy="${eyesY}" r="2.6" fill="#1a1410"/><circle cx="${x + 2}" cy="${eyesY - 2}" r="1.7" fill="#fff"/>`;
  const eyes = {
    round: pup(84) + pup(116),
    happy: `<path d="M77 ${eyesY + 2} q7 -9 14 0M109 ${eyesY + 2} q7 -9 14 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    big: `<ellipse cx="84" cy="${eyesY}" rx="8" ry="9" fill="#fff" stroke="${ink}" stroke-width="2"/><ellipse cx="116" cy="${eyesY}" rx="8" ry="9" fill="#fff" stroke="${ink}" stroke-width="2"/>${pup(85)}${pup(117)}`,
    wink: `${pup(84)}<path d="M109 ${eyesY} q7 -5 14 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    sleepy: `<path d="M77 ${eyesY} q7 6 14 0M109 ${eyesY} q7 6 14 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    lashes: `${pup(84)}${pup(116)}<path d="M76 ${eyesY - 5} l-4 -4M80 ${eyesY - 7} l-2 -5M124 ${eyesY - 5} l4 -4M120 ${eyesY - 7} l2 -5" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`,
    focus: `${pup(84)}${pup(116)}<path d="M76 ${eyesY - 6} h16M108 ${eyesY - 6} h16" stroke="${skinD}" stroke-width="5" stroke-linecap="round"/>`,
    stars: `<g fill="#ffc800" stroke="#e5a500" stroke-width="1.2">${[84, 116].map(x => `<path d="M${x} ${eyesY - 8} l2.4 5.2 5.6 .6 -4.2 3.8 1.2 5.6 -5 -2.9 -5 2.9 1.2 -5.6 -4.2 -3.8 5.6 -.6z"/>`).join('')}</g>`,
  }[pick('eyes')];
  const bc = darken(hc, .9);
  const brows = {
    normal: `<path d="M76 85 q8 -5 16 0M108 85 q8 -5 16 0" stroke="${bc}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    up: `<path d="M76 81 q8 -8 16 -2M108 79 q8 -6 16 2" stroke="${bc}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    angry: `<path d="M76 82 l16 5M124 82 l-16 5" stroke="${bc}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    none: '',
  }[pick('brows')];
  const mouth = {
    smile: `<path d="M88 120 q12 10 24 0" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    grin: `<path d="M86 117 q14 16 28 0 z" fill="#7a1f2b"/><path d="M90 118 h20" stroke="#fff" stroke-width="4"/>`,
    open: `<ellipse cx="100" cy="122" rx="7" ry="8" fill="#7a1f2b"/>`,
    flat: `<path d="M90 121 h20" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
    tongue: `<path d="M86 117 q14 14 28 0 z" fill="#7a1f2b"/><ellipse cx="104" cy="125" rx="6" ry="5" fill="#ff7a8a"/>`,
    smirk: `<path d="M90 122 q12 4 22 -5" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    wow: `<circle cx="100" cy="122" r="5" fill="#7a1f2b"/>`,
    teeth: `<path d="M84 116 q16 18 32 0 z" fill="#7a1f2b"/><path d="M86 117 h28 v4 q-14 3 -28 0z" fill="#fff"/>`,
  }[pick('mouth')];
  const details = {
    none: '',
    freckles: `<g fill="${darken(skin, .7)}" opacity=".6">${[[72, 110], [78, 114], [70, 116], [128, 110], [122, 114], [130, 116]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>`,
    blush: `<ellipse cx="74" cy="114" rx="10" ry="6" fill="#ff6f91" opacity=".45"/><ellipse cx="126" cy="114" rx="10" ry="6" fill="#ff6f91" opacity=".45"/>`,
    mole: `<circle cx="122" cy="122" r="2" fill="${darken(skin, .5)}"/>`,
    bandage: `<g transform="rotate(-20 126 80)"><rect x="114" y="76" width="24" height="9" rx="4" fill="#ffe0b3" stroke="#e5b780" stroke-width="1.5"/><path d="M124 78 v5M128 78 v5" stroke="#e5b780" stroke-width="1.2"/></g>`,
  }[pick('details')];
  const ear = { none: '', studs: `<circle cx="58" cy="114" r="3.2" fill="#ffd84d"/><circle cx="142" cy="114" r="3.2" fill="#ffd84d"/>`, hoops: `<g fill="none" stroke="#ffc800" stroke-width="2.6"><circle cx="58" cy="120" r="6"/><circle cx="142" cy="120" r="6"/></g>`, pearl: `<circle cx="58" cy="116" r="4" fill="#fff" stroke="#ddd"/><circle cx="142" cy="116" r="4" fill="#fff" stroke="#ddd"/>` }[pick('earrings')];
  const glasses = {
    none: '',
    round: `<g fill="none" stroke="#2a2a2a" stroke-width="3.5"><circle cx="84" cy="${eyesY}" r="12"/><circle cx="116" cy="${eyesY}" r="12"/><path d="M96 ${eyesY} h8M72 ${eyesY - 2} l-12 -4M128 ${eyesY - 2} l12 -4"/></g>`,
    square: `<g fill="none" stroke="#2a2a2a" stroke-width="3.5"><rect x="70" y="${eyesY - 10}" width="26" height="20" rx="5"/><rect x="104" y="${eyesY - 10}" width="26" height="20" rx="5"/><path d="M96 ${eyesY} h8M70 ${eyesY - 4} l-10 -3M130 ${eyesY - 4} l10 -3"/></g>`,
    sun: `<g><path d="M68 ${eyesY - 9} h30 v8 q0 12 -15 12 q-15 0 -15 -12z M102 ${eyesY - 9} h30 v8 q0 12 -15 12 q-15 0 -15 -12z" fill="#1d1d1d"/><path d="M98 ${eyesY - 6} h4" stroke="#1d1d1d" stroke-width="3"/><path d="M74 ${eyesY - 5} l8 0" stroke="#fff" stroke-width="2" opacity=".6"/></g>`,
    monocle: `<circle cx="116" cy="${eyesY}" r="12" fill="#fff" fill-opacity=".15" stroke="#c9a227" stroke-width="3.5"/><path d="M126 ${eyesY + 8} q10 20 -2 44" stroke="#c9a227" stroke-width="1.5" fill="none"/>`,
    star: `<g fill="#ff7aa8" fill-opacity=".85" stroke="#d94f83" stroke-width="2">${[84, 116].map(x => `<path d="M${x} ${eyesY - 14} l4 8 9 1 -6.5 6 1.8 9 -8.3 -4.5 -8.3 4.5 1.8 -9 -6.5 -6 9 -1z"/>`).join('')}</g><path d="M96 ${eyesY} h8" stroke="#d94f83" stroke-width="3"/>`,
  }[pick('glasses')];
  const beard = {
    none: '',
    mustache: `<path d="M84 112 q8 -6 16 0 q8 -6 16 0 q-8 6 -16 2 q-8 4 -16 -2z" fill="${hc}"/>`,
    stubble: `<path d="M64 110 Q68 146 100 148 Q132 146 136 110 Q130 134 100 136 Q70 134 64 110Z" fill="${hc}" opacity=".35"/>`,
    beard: `<path d="M62 104 Q64 154 100 156 Q136 154 138 104 Q132 130 118 128 Q100 122 82 128 Q68 130 62 104Z" fill="${hc}"/><path d="M88 122 q12 8 24 0" stroke="#7a1f2b" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  }[pick('beard')];
  const shirtT = pick('shirt'), scD = darken(sc);
  const body = `<path d="M30 200 Q34 160 72 150 L128 150 Q166 160 170 200Z" fill="${sc}"/><path d="M30 200 Q34 170 60 158 Q50 180 52 200Z" fill="#000" opacity=".08"/>` + ({
    hoodie: `<path d="M64 152 Q100 186 136 152 L128 148 Q100 170 72 148Z" fill="${scD}"/><path d="M92 170 v20M108 170 v20" stroke="${darken(sc, .7)}" stroke-width="3" stroke-linecap="round"/>`,
    collar: `<path d="M80 150 L100 172 L120 150 L112 146 L100 160 L88 146Z" fill="#fff"/><circle cx="100" cy="182" r="3" fill="${darken(sc, .6)}"/>`,
    sweater: `<path d="M80 150 Q100 166 120 150" stroke="${darken(sc, .75)}" stroke-width="6" fill="none"/><path d="M40 182 h120" stroke="${darken(sc, .85)}" stroke-width="4" stroke-dasharray="6 6"/>`,
    chess: `<path d="M84 150 Q100 162 116 150" stroke="${darken(sc, .75)}" stroke-width="4" fill="none"/><g fill="#fff" opacity=".9">${[[86, 172], [100, 172], [93, 179], [107, 179], [86, 186], [100, 186], [114, 172], [114, 186]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="7"/>`).join('')}</g>`,
    jacket: `<path d="M72 150 L100 200 L128 150" fill="#fff"/><path d="M72 150 L90 200 M128 150 L110 200" stroke="${darken(sc, .6)}" stroke-width="4"/><path d="M100 170 v30" stroke="#ccc" stroke-width="2"/>`,
    striped: `<g stroke="#fff" stroke-width="5" opacity=".75"><path d="M40 176 h120M34 190 h132"/></g><path d="M84 150 Q100 162 116 150" stroke="${darken(sc, .75)}" stroke-width="4" fill="none"/>`,
    suit: `<path d="M76 150 L100 196 L124 150Z" fill="#fff"/><path d="M96 160 l4 -6 4 6 -4 22z" fill="#d33"/><path d="M76 150 L92 196 M124 150 L108 196" stroke="${darken(sc, .55)}" stroke-width="5"/>`,
  }[shirtT] || `<path d="M84 150 Q100 162 116 150" stroke="${darken(sc, .75)}" stroke-width="4" fill="none"/>`);
  const extra = {
    none: '',
    headphones: `<g><path d="M52 98 Q50 36 100 34 Q150 36 148 98" stroke="#333" stroke-width="7" fill="none"/><rect x="42" y="90" width="18" height="30" rx="8" fill="#ff4b4b"/><rect x="140" y="90" width="18" height="30" rx="8" fill="#ff4b4b"/></g>`,
    bowtie: `<path d="M86 150 L100 158 L86 166Z M114 150 L100 158 L114 166Z" fill="#ff4b4b"/><circle cx="100" cy="158" r="4" fill="#c93030"/>`,
    medal: `<path d="M90 150 L100 172 L110 150" stroke="#1cb0f6" stroke-width="6" fill="none"/><circle cx="100" cy="180" r="10" fill="#ffc800" stroke="#e5a500" stroke-width="3"/><text x="100" y="184.5" text-anchor="middle" font-size="12" font-weight="900" fill="#a16b00">1</text>`,
    scarf: `<path d="M70 146 Q100 162 130 146 L132 158 Q100 174 68 158Z" fill="#ff4b4b"/><path d="M116 160 l6 30 l10 -2 l-6 -30z" fill="#ff4b4b"/><path d="M76 150 v8M88 154 v8M100 156 v8M112 154 v8M124 150 v8" stroke="#fff" stroke-width="3" opacity=".6"/>`,
    pawn: `<g transform="translate(136 156)"><circle cx="12" cy="8" r="7" fill="#fff" stroke="#333" stroke-width="2.5"/><path d="M5 30 Q7 18 12 15 Q17 18 19 30Z" fill="#fff" stroke="#333" stroke-width="2.5"/><rect x="2" y="30" width="20" height="6" rx="3" fill="#fff" stroke="#333" stroke-width="2.5"/></g>`,
  }[pick('extra')];
  const hat = {
    none: '',
    cap: `<path d="M56 78 Q58 38 100 36 Q142 38 144 78 Z" fill="#ff4b4b"/><path d="M100 76 Q150 72 170 84 Q150 90 100 82Z" fill="#d93636"/><circle cx="100" cy="38" r="5" fill="#d93636"/>`,
    beanie: `<path d="M56 84 Q56 34 100 32 Q144 34 144 84 Z" fill="#1cb0f6"/><rect x="52" y="74" width="96" height="16" rx="8" fill="#1899d6"/><circle cx="100" cy="30" r="9" fill="#fff"/>`,
    crown: `<path d="M64 66 L60 30 L80 48 L100 24 L120 48 L140 30 L136 66Z" fill="#ffc800" stroke="#e5a500" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="52" r="5" fill="#ff4b4b"/><circle cx="78" cy="58" r="4" fill="#1cb0f6"/><circle cx="122" cy="58" r="4" fill="#58cc02"/>`,
    headband: `<path d="M58 78 Q100 60 142 78 L142 88 Q100 70 58 88Z" fill="#ff4b4b"/><path d="M140 80 l16 -8 l-4 14z" fill="#ff4b4b"/>`,
    wizard: `<path d="M50 74 Q100 60 150 74 L140 82 Q100 72 60 82Z" fill="#4b2a99"/><path d="M64 72 L104 4 L136 72Z" fill="#6a3fd1"/><g fill="#ffc800"><circle cx="96" cy="40" r="3"/><circle cx="112" cy="56" r="2.4"/><circle cx="104" cy="24" r="2"/></g>`,
    knight: `<path d="M56 92 Q56 30 100 28 Q144 30 144 92 L134 92 L134 78 L66 78 L66 92Z" fill="#b8c0c8" stroke="#7d8790" stroke-width="3"/><path d="M66 84 h68" stroke="#5d666e" stroke-width="5"/><path d="M100 28 q10 -20 30 -18 q-14 8 -16 22" fill="#ff4b4b"/>`,
    bow: `<g transform="translate(128 52)"><path d="M0 0 L-16 -10 L-16 10Z M0 0 L16 -10 L16 10Z" fill="#ff7aa8"/><circle r="5" fill="#e0558b"/></g>`,
    chef: `<path d="M64 78 h72 v-12 h-72z" fill="#fff" stroke="#ddd" stroke-width="2"/><g fill="#fff" stroke="#ddd" stroke-width="2"><circle cx="78" cy="50" r="18"/><circle cx="100" cy="40" r="20"/><circle cx="122" cy="50" r="18"/></g><rect x="66" y="52" width="68" height="16" fill="#fff"/>`,
  }[pick('hat')];
  const out = `<svg width="${size}" height="${size}" viewBox="0 0 200 200" class="avatar" aria-hidden="true" shape-rendering="geometricPrecision"><defs><clipPath id="${uid}"><circle cx="100" cy="100" r="100"/></clipPath>
  <radialGradient id="${uid}f" cx=".42" cy=".38" r=".75"><stop offset="0" stop-color="${skin}"/><stop offset=".75" stop-color="${skin}"/><stop offset="1" stop-color="${skinD}"/></radialGradient></defs>
  <g clip-path="url(#${uid})">${bg}${back}${body}
  <rect x="86" y="128" width="28" height="26" rx="8" fill="${darken(skin, .88)}"/>
  <ellipse cx="58" cy="102" rx="9" ry="12" fill="${skin}"/><ellipse cx="142" cy="102" rx="9" ry="12" fill="${skin}"/>
  <g fill="url(#${uid}f)">${faceSh}</g>
  <ellipse cx="74" cy="114" rx="7" ry="4" fill="#ff8fa3" opacity=".3"/><ellipse cx="126" cy="114" rx="7" ry="4" fill="#ff8fa3" opacity=".3"/>
  <path d="M98 104 q4 6 0 9" stroke="${darken(skin, .75)}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${lite ? '' : details}${beard}${mouth}${eyes}${brows}${front}${lite ? '' : hl}${lite ? '' : ear}${glasses}${lite && !['headphones', 'medal'].includes(pick('extra')) ? '' : extra}${hat}</g></svg>`;
  return lite ? out.replace(/stroke-width="4"/g, 'stroke-width="6"').replace(/stroke-width="3\.5"/g, 'stroke-width="5"') : out;
}
