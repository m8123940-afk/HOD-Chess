// Звуки синтезируются локально через Web Audio (без внешних файлов)
let ctx = null, enabled = true;
export const setSound = (v) => { enabled = v; };
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, t0, dur, { type = 'sine', vol = .25, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, c.currentTime + t0 + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
  o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + .02);
}
function knock(t0 = 0, vol = .5, freq = 1800) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * .06), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + t0);
  tone(freq / 9, t0, .07, { vol: vol * .5 });
}
export const sfx = {
  move() { if (enabled) knock(0, .7, 1500); },
  capture() { if (enabled) { knock(0, .8, 1100); knock(.045, .6, 2200); } },
  check() { if (enabled) { knock(0, .7, 1500); tone(880, .02, .12, { type: 'triangle', vol: .12 }); } },
  correct() { if (enabled) { tone(784, 0, .12, { type: 'triangle', vol: .22 }); tone(1175, .09, .22, { type: 'triangle', vol: .22 }); } },
  wrong() { if (enabled) { tone(220, 0, .18, { type: 'square', vol: .08, slide: .8 }); tone(180, .1, .22, { type: 'square', vol: .07, slide: .7 }); } },
  tap() { if (enabled) tone(660, 0, .05, { type: 'triangle', vol: .08 }); },
  star() { if (enabled) { tone(1318, 0, .1, { type: 'triangle', vol: .15 }); tone(1760, .06, .14, { type: 'triangle', vol: .12 }); } },
  complete() { if (enabled) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .09, .28, { type: 'triangle', vol: .2 })); },
  fail() { if (enabled) [392, 330, 262].forEach((f, i) => tone(f, i * .14, .3, { type: 'triangle', vol: .16 })); },
  unlock() { if (enabled) [880, 1109, 1319].forEach((f, i) => tone(f, i * .07, .2, { type: 'sine', vol: .2 })); },
};
export const unlockAudio = () => ac();
// Разблокировка звука на iPhone/Android: при первом касании запускаем аудио и голос (браузеры требуют жест пользователя)
let unlocked = false;
function unlockAll() {
  if (unlocked) return; unlocked = true;
  try { const c = ac(); if (c) { const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); c.resume && c.resume(); } } catch {}
  try { if ('speechSynthesis' in window && !(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech)) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch {}
}
['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAll, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { try { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume(); } catch {} });
