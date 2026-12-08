// Озвучка Хопа. Браузер (Windows, Android Chrome): Web Speech API с русским голосом.
// Android-приложение (Capacitor WebView не умеет speechSynthesis): плагин @capacitor-community/text-to-speech.
let cfg = { on: true, voice: '', rate: 1, pitch: 1.15 };
export const setVoiceCfg = (c) => { cfg = { ...cfg, ...c }; };
const plugin = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech;
export function voices() { try { return speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)); } catch { return []; } }
export const ttsAvailable = () => !!plugin() || ('speechSynthesis' in window);
const clean = (html) => { const d = document.createElement('div'); d.innerHTML = html; return (d.textContent || '').replace(/[★✓✕⚡🔥💎❄️🎯⏱📖💚🎲]/g, '').replace(/\s+/g, ' ').replace(/Кр([a-h])/g, 'король $1').trim(); };
// шахматные обозначения читаем словами: «Nf3» → «конь f3»
const san = (t) => t.replace(/\b([KQRBN])x?([a-h][1-8])[+#]?/g, (_, p, sq) => ({ K: 'король ', Q: 'ферзь ', R: 'ладья ', B: 'слон ', N: 'конь ' }[p] + sq)).replace(/O-O-O/g, 'длинная рокировка').replace(/O-O/g, 'короткая рокировка');
export function speak(html) {
  if (!cfg.on) return; const text = san(clean(html)); if (!text) return;
  const p = plugin();
  if (p) { p.stop().catch(() => {}); p.speak({ text, lang: 'ru-RU', rate: cfg.rate, pitch: cfg.pitch, volume: 1 }).catch(() => {}); return; }
  try {
    const synth = window.speechSynthesis; synth.cancel(); if (synth.paused) synth.resume();
    const vs = voices(); const pick = vs.find(v => v.name === cfg.voice) || vs.find(v => /Google|Svetlana|Dariya|Irina|Pavel|Dmitry|Microsoft|Milena|Yuri/i.test(v.name)) || vs[0];
    // Chrome обрывает длинные фразы — читаем по предложениям; после cancel() нужна пауза, иначе на Android бывает тишина
    const parts = text.match(/[^.!?…]+[.!?…]*/g) || [text];
    setTimeout(() => parts.forEach(t => { t = t.trim(); if (!t) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'ru-RU'; u.rate = cfg.rate; u.pitch = cfg.pitch; u.volume = 1; if (pick) u.voice = pick; synth.speak(u); }), 60);
  } catch {}
}
export function stopSpeak() { try { const p = plugin(); if (p) p.stop(); else speechSynthesis.cancel(); } catch {} }
try { speechSynthesis.onvoiceschanged = () => {}; speechSynthesis.getVoices(); } catch {}
