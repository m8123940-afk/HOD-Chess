export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function toast(msg, ms = 2200) { const t = el(`<div class="toast">${msg}</div>`); document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
export function modal(html, { onClose } = {}) {
  const back = el(`<div class="modal-back"><div class="modal">${html}</div></div>`);
  const close = () => { back.remove(); onClose && onClose(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  document.body.appendChild(back); return { el: back, close };
}
export function confirmBox(text, yes = 'Да', no = 'Отмена') {
  return new Promise(res => {
    const m = modal(`<h2 style="font-size:20px">${text}</h2><button class="btn red wide" data-y>${yes}</button><button class="btn gray wide" data-close>${no}</button>`, { onClose: () => res(false) });
    m.el.querySelector('[data-y]').onclick = () => { m.el.remove(); res(true); };
  });
}
export function confetti(n = 120) {
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio; const g = c.getContext('2d');
  const cols = ['#58cc02', '#1cb0f6', '#ffc800', '#ff4b4b', '#ce82ff', '#ff9600'];
  const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 24 * devicePixelRatio, vy: (-Math.random() * 22 - 8) * devicePixelRatio, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[n % 6 + Math.floor(Math.random() * 6)] || cols[0] }));
  let t = 0; (function f() {
    g.clearRect(0, 0, W, H); t++;
    ps.forEach(p => { p.vy += .6 * devicePixelRatio; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r, -p.r / 2, p.r * 2 * devicePixelRatio / 1.5, p.r * devicePixelRatio / 1.5); g.restore(); });
    if (t < 160) requestAnimationFrame(f); else c.remove();
  })();
}
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export function haptic(ms = 12) { if (window.__hodHaptics === false) return; try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
