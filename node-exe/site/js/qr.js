// QR-коды: показать свой код друга и отсканировать чужой камерой
import qrcode from './vendor/qrcode.mjs';
import { modal, toast, $ } from './ui.js';
export function qrSVG(text, size = 240) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), c = size / (n + 8); let r = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) r += `<rect x="${(x + 4) * c}" y="${(y + 4) * c}" width="${c + .3}" height="${c + .3}"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="background:#fff;border-radius:16px"><g fill="#1d2b12">${r}</g></svg>`;
}
function loadJsQR() { return window.jsQR ? Promise.resolve(window.jsQR) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'js/vendor/jsQR.js'; s.onload = () => res(window.jsQR); s.onerror = rej; document.head.appendChild(s); }); }
// Сканирование: возвращает строку из QR
export function scanQR() {
  return new Promise(async (resolve) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Камера недоступна в этом браузере'); return resolve(null); }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { toast('Нет доступа к камере'); return resolve(null); }
    const m = modal(`<h2>Наведи камеру на QR-код друга</h2><div style="position:relative;border-radius:16px;overflow:hidden;background:#000"><video playsinline muted style="width:100%;display:block"></video><div style="position:absolute;inset:18%;border:4px solid #58cc02;border-radius:16px"></div></div><button class="btn gray wide" data-close>Отмена</button>`, { onClose: () => { stop(); resolve(null); } });
    const video = $('video', m.el); video.srcObject = stream; await video.play().catch(() => {});
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    const det = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
    const jsQR = det ? null : await loadJsQR().catch(() => null);
    let done = false; const stop = () => { done = true; stream.getTracks().forEach(t => t.stop()); };
    const tick = async () => {
      if (done) return;
      if (video.videoWidth) {
        try {
          if (det) { const r = await det.detect(video); if (r[0]) return finish(r[0].rawValue); }
          else if (jsQR) { cv.width = video.videoWidth; cv.height = video.videoHeight; cx.drawImage(video, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height); const r = jsQR(d.data, d.width, d.height); if (r) return finish(r.data); }
        } catch {}
      }
      requestAnimationFrame(tick);
    };
    const finish = (txt) => { stop(); m.el.remove(); resolve(txt); };
    tick();
  });
}
