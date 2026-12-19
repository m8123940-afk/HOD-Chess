// Шахматная доска: клетки создаются один раз, фигуры анимируются по разнице позиций.
const FILES = 'abcdefgh';
// Наборы фигур (все — со свободными лицензиями, см. licenses/PIECES.txt)
export const PIECE_SETS = [['cburnett', 'Классика'], ['merida', 'Мерида'], ['chessnut', 'Chessnut'], ['celtic', 'Кельтские'], ['fantasy', 'Фэнтези'], ['spatial', 'Объёмные'], ['papercut', 'Бумага'], ['mpchess', 'Строгие'], ['totoy', 'Минимал'], ['rhosgfx', 'Деревянные']];
export const BOARD_PIECES = { set: 'cburnett' };
export const PIECE_URL = (p) => `assets/pieces/${BOARD_PIECES.set}/${p}.svg`;
export function fenToMap(fen) {
  const map = {}; const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { const color = ch === ch.toUpperCase() ? 'w' : 'b'; map[FILES[f] + (8 - ri)] = color + ch.toUpperCase(); f++; } } });
  return map;
}
const STAR = `<svg viewBox="0 0 40 40" class="star"><path d="M20 3l5 10.3 11.3 1.5-8.3 7.8 2.1 11.2L20 28.3 9.9 33.8 12 22.6 3.7 14.8 15 13.3Z" fill="#ffc800" stroke="#e5a500" stroke-width="2" stroke-linejoin="round"/></svg>`;

export const BOARD_PREFS = { autoQueen: false };
export class Board {
  constructor(el, opts = {}) {
    this.el = el; this.orientation = opts.orientation || 'w'; this.map = {}; this.pcs = {};
    this.dests = opts.dests || null; this.onMove = opts.onMove || null; this.enabled = true;
    this.sel = null; this.marks = {}; this.arrowList = []; this.userArrows = []; this.userSq = []; this.pre = []; this.premove = null;
    el.classList.add('board'); el.innerHTML = '<div class="sqs"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 800 800"></svg>';
    this.sqEl = {}; this.sqs = el.querySelector('.sqs'); this.pl = el.querySelector('.pieces'); this.svg = el.querySelector('.arrows');
    this.buildSquares(); this.bind();
  }
  buildSquares() {
    this.sqs.innerHTML = '';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const f = this.orientation === 'w' ? c : 7 - c, rank = this.orientation === 'w' ? 8 - r : r + 1;
      const sq = FILES[f] + rank, d = document.createElement('div');
      d.className = 'sq ' + ((f + rank) % 2 === 1 ? 'd' : 'l'); d.dataset.sq = sq;
      if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="coord f">${FILES[f]}</span>`);
      if (c === 0) d.insertAdjacentHTML('beforeend', `<span class="coord r">${rank}</span>`);
      this.sqs.appendChild(d); this.sqEl[sq] = d;
    }
  }
  flip(o) { this.orientation = o || (this.orientation === 'w' ? 'b' : 'w'); this.buildSquares(); this.applyMarks(); for (const [sq, e] of Object.entries(this.pcs)) this.place(e, sq); this.drawArrows(); }
  xy(sq) { const f = FILES.indexOf(sq[0]), r = +sq[1]; return this.orientation === 'w' ? [f, 8 - r] : [7 - f, r - 1]; }
  place(e, sq) { const [x, y] = this.xy(sq); e.style.transform = `translate(${x * 100}%,${y * 100}%)`; e.dataset.sq = sq; }
  mkPiece(p, sq) { const e = document.createElement('div'); e.className = 'pc'; e.innerHTML = `<img alt="" src="${PIECE_URL(p)}">`; e.dataset.p = p; this.place(e, sq); this.pl.appendChild(e); return e; }
  // позиция: FEN или объект {e4:'wP'}
  set(pos, animate = true) {
    let nm = typeof pos === 'string' ? fenToMap(pos) : { ...pos };
    this.real = { ...nm }; if (this.pre.length) nm = this.virtual();
    const old = this.pcs, next = {}, removed = [];
    for (const [sq, e] of Object.entries(old)) { if (nm[sq] === e.dataset.p) next[sq] = e; else removed.push([sq, e]); }
    const adds = Object.entries(nm).filter(([sq]) => !next[sq]);
    for (const [sq, p] of adds) {
      let best = -1, bd = 99;
      removed.forEach(([osq, e], i) => { if (e.dataset.p !== p) return; const d = Math.abs(osq.charCodeAt(0) - sq.charCodeAt(0)) + Math.abs(+osq[1] - +sq[1]); if (d < bd) { bd = d; best = i; } });
      if (animate && best >= 0) { const [, e] = removed.splice(best, 1)[0]; e.style.zIndex = 5; this.place(e, sq); setTimeout(() => e.style.zIndex = '', 260); next[sq] = e; }
      else { const e = this.mkPiece(p, sq); if (animate) e.classList.add('appear'); next[sq] = e; }
    }
    for (const [, e] of removed) { if (animate) { e.classList.add('fade'); setTimeout(() => e.remove(), 220); } else e.remove(); }
    this.pcs = next; this.map = nm; this.deselect(); this.markPre();
  }
  // ---------- предходы (premove), как на Chess.com: сколько угодно подряд ----------
  virtual() { const m = { ...this.real }; for (const [f, t] of this.pre) { const p = m[f]; if (!p) continue; delete m[f]; m[t] = p[1] === 'P' && (t[1] === '8' || t[1] === '1') ? p[0] + 'Q' : p; if (p[1] === 'K' && Math.abs(f.charCodeAt(0) - t.charCodeAt(0)) === 2) { const r = t[0] === 'g' ? 'h' : 'a', rt = t[0] === 'g' ? 'f' : 'd'; const rk = m[r + t[1]]; if (rk) { delete m[r + t[1]]; m[rt + t[1]] = rk; } } } return m; }
  markPre() { Object.values(this.sqEl).forEach(d => d.classList.remove('pre')); this.pre.forEach(([f, t]) => { this.sqEl[f]?.classList.add('pre'); this.sqEl[t]?.classList.add('pre'); }); }
  preActive() { return this.premove && this.premove.active(); }
  preDests(sq) {
    const m = this.map, p = m[sq]; if (!p || !this.premove || p[0] !== this.premove.color) return [];
    const f = FILES.indexOf(sq[0]), r = +sq[1], out = [], t = p[1], c = p[0];
    const add = (ff, rr) => { if (ff < 0 || ff > 7 || rr < 1 || rr > 8) return; const s2 = FILES[ff] + rr; if (m[s2] && m[s2][0] === c) return; out.push(s2); };
    const ray = (dirs, n) => dirs.forEach(([a, b]) => { for (let i = 1; i <= n; i++) add(f + a * i, r + b * i); });
    const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], O = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (t === 'N') [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([a, b]) => add(f + a, r + b));
    if (t === 'B') ray(D, 7); if (t === 'R') ray(O, 7); if (t === 'Q') ray([...D, ...O], 7);
    if (t === 'K') { ray([...D, ...O], 1); const home = c === 'w' ? 1 : 8; if (r === home && f === 4) { add(6, r); add(2, r); } }
    if (t === 'P') { const d = c === 'w' ? 1 : -1; if (!m[FILES[f] + (r + d)]) { add(f, r + d); if ((c === 'w' ? r === 2 : r === 7) && !m[FILES[f] + (r + 2 * d)]) add(f, r + 2 * d); } add(f - 1, r + d); add(f + 1, r + d); }
    return [...new Set(out)];
  }
  addPremove(f, t) { this.pre.push([f, t]); const real = this.real; this.set(real, true); this.real = real; }
  clearPremoves() { if (!this.pre.length) return; this.pre = []; this.set(this.real || this.map, true); }
  // вызывать, когда снова твой ход: выполняет первый предход, если он легален; иначе очищает очередь
  runPremove() {
    if (!this.pre.length) return false; const [f, t] = this.pre.shift();
    const ds = this.dests ? this.dests(f) : [];
    if (!ds.includes(t)) { this.pre = []; this.set(this.real, true); return false; }
    const p = this.real[f]; const promo = p && p[1] === 'P' && (t[1] === '8' || t[1] === '1') ? 'q' : undefined;
    this.onMove && this.onMove(f, t, promo); return true;
  }
  // подсветки: {last:[a,b], check:'e1', target:[...], hint:[...], stars:[...]}
  setMarks(m) { this.marks = { ...this.marks, ...m }; this.applyMarks(); }
  clearMarks() { this.marks = {}; this.applyMarks(); }
  applyMarks() {
    for (const [sq, d] of Object.entries(this.sqEl)) {
      d.classList.remove('last', 'check', 'target', 'hint');
      const st = d.querySelector('.star:not(.got)'); if (st && !(this.marks.stars || []).includes(sq)) st.remove();
    }
    (this.marks.last || []).forEach(s => this.sqEl[s]?.classList.add('last'));
    if (this.marks.check) this.sqEl[this.marks.check]?.classList.add('check');
    (this.marks.target || []).forEach(s => this.sqEl[s]?.classList.add('target'));
    (this.marks.hint || []).forEach(s => this.sqEl[s]?.classList.add('hint'));
    (this.marks.stars || []).forEach(s => { const d = this.sqEl[s]; if (d && !d.querySelector('.star:not(.got)')) d.insertAdjacentHTML('beforeend', STAR); });
  }
  collectStar(sq) { const st = this.sqEl[sq]?.querySelector('.star:not(.got)'); if (st) { st.classList.add('got'); setTimeout(() => st.remove(), 500); } this.marks.stars = (this.marks.stars || []).filter(s => s !== sq); }
  flash(sq, good) { const d = this.sqEl[sq]; if (!d) return; const c = good ? 'goodflash' : 'badflash'; d.classList.remove(c); void d.offsetWidth; d.classList.add(c); setTimeout(() => d.classList.remove(c), 1000); }
  arrows(list) { this.arrowList = list || []; this.drawArrows(); }
  clearUser() { if (!this.userArrows.length && !this.userSq.length) return; this.userArrows = []; this.userSq = []; this.drawArrows(); }
  drawArrows() {
    const col = { g: '#15781b', b: '#003088', r: '#882020', y: '#e68f00' };
    let defs = '<defs>' + Object.entries(col).map(([k, c]) => `<marker id="ah-${k}" markerWidth="4" markerHeight="4" refX="2.05" refY="2" orient="auto"><path d="M0,0 V4 L3,2 Z" fill="${c}"/></marker>`).join('') + '</defs>';
    const all = [...this.arrowList, ...this.userArrows];
    const body = this.userSq.map(sq => { const [x, y] = this.xy(sq); return `<circle cx="${x * 100 + 50}" cy="${y * 100 + 50}" r="45" fill="none" stroke="${col[sq.c || 'r'] || '#882020'}" stroke-width="7" opacity=".8"/>`; }).join('') + all.map(a => {
      const [x1, y1] = this.xy(a.from), [x2, y2] = this.xy(a.to); const k = a.c || 'g';
      const cx1 = x1 * 100 + 50, cy1 = y1 * 100 + 50, cx2 = x2 * 100 + 50, cy2 = y2 * 100 + 50;
      const op = a.u ? ' opacity=".82"' : '';
      if (Math.abs(x2 - x1) * Math.abs(y2 - y1) === 2) { // ход конём — стрелка буквой «Г», как на Chess.com
        const long = Math.abs(x2 - x1) === 2; const mx = long ? cx2 : cx1, my = long ? cy1 : cy2;
        const dx2 = cx2 - mx, dy2 = cy2 - my, l2 = Math.hypot(dx2, dy2), ex2 = cx2 - dx2 / l2 * 30, ey2 = cy2 - dy2 / l2 * 30;
        return `<path class="ar${a.u ? ' u' : ''}" d="M${cx1} ${cy1} L${mx} ${my} L${ex2} ${ey2}" fill="none" stroke="${col[k]}" stroke-width="20" stroke-linejoin="round" stroke-linecap="round" marker-end="url(#ah-${k})"${op}/>`;
      }
      const dx = cx2 - cx1, dy = cy2 - cy1, len = Math.hypot(dx, dy), ex = cx2 - dx / len * 30, ey = cy2 - dy / len * 30;
      return `<line${op} class="ar${a.u ? ' u' : ''}" x1="${cx1}" y1="${cy1}" x2="${ex}" y2="${ey}" stroke="${col[k]}" stroke-width="20" stroke-linecap="round" marker-end="url(#ah-${k})"/>`;
    }).join('');
    this.svg.innerHTML = defs + body;
  }
  // интерактив
  setDests(fn) { this.dests = fn; }
  showDots(from) {
    this.hideDots(); const ds = this.dests ? this.dests(from) : [];
    ds.forEach(t => { const d = this.sqEl[t]; if (!d) return; d.insertAdjacentHTML('beforeend', this.map[t] ? '<i class="ring"></i>' : '<i class="dot"></i>'); });
    return ds;
  }
  hideDots() { this.sqs.querySelectorAll('.dot,.ring').forEach(e => e.remove()); }
  deselect() { if (this.sel) this.sqEl[this.sel]?.classList.remove('sel'); this.sel = null; this.hideDots(); }
  select(sq, pre) { this.deselect(); this.sel = sq; this.sqEl[sq].classList.add('sel'); this.curDests = pre ? (this.hideDots(), pre.forEach(t => this.sqEl[t]?.insertAdjacentHTML('beforeend', '<i class="dot pre"></i>')), pre) : this.showDots(sq); }
  sqAt(x, y) { const r = this.el.getBoundingClientRect(); const c = Math.floor((x - r.left) / r.width * 8), ro = Math.floor((y - r.top) / r.height * 8); if (c < 0 || c > 7 || ro < 0 || ro > 7) return null; const f = this.orientation === 'w' ? c : 7 - c, rank = this.orientation === 'w' ? 8 - ro : ro + 1; return FILES[f] + rank; }
  bind() {
    let drag = null, rStart = null;
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.addEventListener('pointerdown', (ev) => {
      if (ev.button === 2) { rStart = this.sqAt(ev.clientX, ev.clientY); if (this.pre.length) this.clearPremoves(); return; }
      if (ev.button > 0) return; this.clearUser();
      if (!this.enabled) return; const sq = this.sqAt(ev.clientX, ev.clientY); if (!sq) return;
      if (this.onSquare && this.onSquare(sq) === true) return;
      if (this.sel && this.sel !== sq && (this.curDests || []).includes(sq)) { const f = this.sel; this.deselect(); this.finishMove(f, sq); return; }
      const pm = this.preActive();
      const ds = pm ? this.preDests(sq) : (this.dests ? this.dests(sq) : []);
      if (this.map[sq] && ds.length) {
        this.select(sq, pm ? ds : null); const e = this.pcs[sq];
        if (e) { drag = { e, from: sq, x0: ev.clientX, y0: ev.clientY, moved: false, touch: ev.pointerType !== 'mouse' }; e.classList.add('lift'); this.el.setPointerCapture(ev.pointerId); }
      } else { if (this.sel) this.deselect(); else if (pm && this.pre.length) this.clearPremoves(); if (this.map[sq] && this.onBadPick && !pm) this.onBadPick(sq); }
    });
    this.el.addEventListener('pointermove', (ev) => {
      if (!drag) return; const dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return; drag.moved = true; drag.e.classList.add('drag'); drag.e.classList.toggle('touch', drag.touch);
      const r = this.el.getBoundingClientRect(), w = r.width / 8;
      // как на chess.com: фигура заметно увеличивается; на телефоне ещё и поднимается над пальцем, чтобы её было видно
      drag.e.style.transform = `translate(${ev.clientX - r.left - w / 2}px,${ev.clientY - r.top - w / 2 - (drag.touch ? w * .85 : 0)}px)`;
      const h = this.sqAt(ev.clientX, ev.clientY); if (h !== drag.hov) { if (drag.hov) this.sqEl[drag.hov]?.classList.remove('hov'); drag.hov = h; if (h) this.sqEl[h]?.classList.add('hov'); }
    });
    const end = (ev) => {
      if (ev.button === 2 && rStart) {
        const to = this.sqAt(ev.clientX, ev.clientY); const c = ev.shiftKey ? 'g' : ev.ctrlKey ? 'r' : ev.altKey ? 'b' : 'y';
        if (to && to !== rStart) { const i = this.userArrows.findIndex(a => a.from === rStart && a.to === to); if (i >= 0) this.userArrows.splice(i, 1); else this.userArrows.push({ from: rStart, to, c, u: 1 }); }
        else if (to) { const i = this.userSq.findIndex(x => x === to); if (i >= 0) this.userSq.splice(i, 1); else this.userSq.push(to); }
        rStart = null; this.drawArrows(); return;
      }
      if (!drag) return; const d = drag; drag = null; d.e.classList.remove('drag', 'lift', 'touch'); if (d.hov) this.sqEl[d.hov]?.classList.remove('hov');
      if (!d.moved) return; const to = this.sqAt(ev.clientX, ev.clientY);
      if (to && to !== d.from && (this.curDests || []).includes(to)) { this.place(d.e, to); this.deselect(); this.finishMove(d.from, to, true); }
      else { this.place(d.e, d.from); }
    };
    this.el.addEventListener('pointerup', end); this.el.addEventListener('pointercancel', end);
  }
  finishMove(f, t) { if (this.preActive()) { this.addPremove(f, t); return; } this.tryMove(f, t); }
  async tryMove(from, to) {
    let promo;
    const p = this.map[from];
    if (p && p[1] === 'P' && (to[1] === '8' || to[1] === '1')) promo = BOARD_PREFS.autoQueen ? 'q' : await this.askPromo(to, p[0]);
    this.onMove && this.onMove(from, to, promo);
  }
  askPromo(sq, color) {
    return new Promise(res => {
      const [x, y] = this.xy(sq); const box = document.createElement('div'); box.className = 'promo';
      box.style.left = (x * 12.5) + '%'; box.style.width = '12.5%'; if (y < 4) box.style.top = '0'; else box.style.bottom = '0';
      ['Q', 'R', 'B', 'N'].forEach(t => { const b = document.createElement('button'); b.style.width = '100%'; b.style.height = 'auto'; b.style.aspectRatio = '1'; b.innerHTML = `<img src="${PIECE_URL(color + t)}" style="width:100%">`; b.onpointerdown = (e) => { e.stopPropagation(); box.remove(); res(t.toLowerCase()); }; box.appendChild(b); });
      this.el.appendChild(box);
    });
  }
}
