// Вход через Google и синхронизация прогресса через Google Drive (скрытая папка приложения appDataFolder).
// Файл виден только приложению ХОД в Drive самого пользователя — никакого своего сервера не нужно.
// Настройка: в js/config.js укажите GOOGLE_CLIENT_ID (инструкция — в README.txt).
import { GOOGLE_CLIENT_ID } from './config.js';
import * as store from './store.js';

const SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
const FILE = 'hod-progress.json';
let tokenClient = null, token = null, tokenExp = 0, gisLoading = null;

export const googleConfigured = () => !!GOOGLE_CLIENT_ID;
function loadGIS() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if (gisLoading) return gisLoading;
  gisLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => { gisLoading = null; rej(new Error('gis')); }; document.head.appendChild(s); });
  return gisLoading;
}
// Получить доступ. Вызывать из обработчика нажатия (иначе браузер заблокирует окно Google).
export async function googleToken({ silent = false, hint = '' } = {}) {
  if (token && Date.now() < tokenExp - 60000) return token;
  if (!GOOGLE_CLIENT_ID) throw new Error('not-configured');
  await loadGIS();
  return new Promise((res, rej) => {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPES, login_hint: hint || undefined,
      callback: (r) => { if (r.error) return rej(new Error(r.error)); token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; res(token); },
      error_callback: (e) => rej(new Error(e && e.type || 'popup')),
    });
    tokenClient.requestAccessToken({ prompt: silent ? '' : 'select_account' });
  });
}
async function api(url, opts = {}) {
  const t = await googleToken({ silent: true, hint: (googleAccount() || {}).email });
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + t, ...(opts.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error('auth'); }
  if (!r.ok) throw new Error('http ' + r.status);
  return r;
}
export async function googleProfile() { const r = await api('https://www.googleapis.com/oauth2/v3/userinfo'); return r.json(); } // {sub, name, email, picture}
async function fileId() {
  const r = await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${FILE}'`)}&fields=files(id,modifiedTime)`);
  const j = await r.json(); return j.files && j.files[0] ? j.files[0].id : null;
}
export async function driveLoad() { const id = await fileId(); if (!id) return null; const r = await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`); return r.json(); }
export async function driveSave(obj) {
  const id = await fileId(); const body = JSON.stringify(obj);
  if (id) { await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); return; }
  const meta = { name: FILE, parents: ['appDataFolder'], mimeType: 'application/json' };
  const fd = new FormData(); fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' })); fd.append('file', new Blob([body], { type: 'application/json' }));
  await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body: fd });
}
// данные Google-аккаунта, привязанного к текущему профилю
export function googleAccount() { const a = store.activeAccount && store.activeAccount(); return a && a.google ? a.google : null; }
export function googleSignOut() { try { if (token && window.google) google.accounts.oauth2.revoke(token, () => {}); } catch {} token = null; tokenExp = 0; }
