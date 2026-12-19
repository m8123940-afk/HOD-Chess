// ХОД — сервер push-уведомлений для Cloudflare Workers (бесплатный тариф).
// Нужно: KV-хранилище с привязкой SUBS, секрет VAPID_PRIVATE_JWK, переменные VAPID_PUBLIC и CONTACT (email),
// и Cron Trigger «*/30 * * * *». Подробно — README.txt.
// Сервер присылает пустой «толчок» (без текста): текст уведомления выбирает сам ХОД на устройстве.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...CORS, 'Content-Type': 'application/json' } });
async function idOf(endpoint) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)); return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join(''); }
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let KEY = null;
async function vapidJWT(aud, env) {
  if (!KEY) KEY = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const data = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:' + (env.CONTACT || 'admin@example.com') });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, KEY, new TextEncoder().encode(data));
  return data + '.' + b64u(sig);
}
async function push(sub, env) {
  const jwt = await vapidJWT(new URL(sub.endpoint).origin, env);
  return fetch(sub.endpoint, { method: 'POST', headers: { TTL: '43200', Urgency: 'normal', Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`, 'Content-Length': '0' } });
}
const localNow = (tz) => new Date(Date.now() + (tz || 0) * 60000); // tz — смещение пользователя в минутах
const dayOf = (d) => d.toISOString().slice(0, 10);
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    if (req.method !== 'POST') return json({ ok: true, service: 'hod-push' });
    let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    if (url.pathname === '/subscribe') {
      if (!b.sub || !b.sub.endpoint || !/^https:\/\//.test(b.sub.endpoint) || !/^\d\d:\d\d$/.test(b.remind || '')) return json({ error: 'bad' }, 400);
      const id = await idOf(b.sub.endpoint); const old = JSON.parse(await env.SUBS.get(id) || '{}');
      await env.SUBS.put(id, JSON.stringify({ ...old, sub: b.sub, remind: b.remind, tz: +b.tz || 0, lastDay: b.lastDay || old.lastDay || '' }));
      return json({ ok: true });
    }
    if (url.pathname === '/seen' && b.endpoint) { const id = await idOf(b.endpoint); const v = await env.SUBS.get(id); if (v) await env.SUBS.put(id, JSON.stringify({ ...JSON.parse(v), lastDay: String(b.day || '').slice(0, 10) })); return json({ ok: true }); }
    if (url.pathname === '/unsubscribe' && b.endpoint) { await env.SUBS.delete(await idOf(b.endpoint)); return json({ ok: true }); }
    return json({ error: 'not found' }, 404);
  },
  async scheduled(ev, env, ctx) {
    let cursor;
    do {
      const page = await env.SUBS.list({ cursor }); cursor = page.list_complete ? null : page.cursor;
      for (const k of page.keys) {
        const v = JSON.parse(await env.SUBS.get(k.name) || 'null'); if (!v) continue;
        const now = localNow(v.tz), today = dayOf(now); const [h, m] = v.remind.split(':').map(Number);
        const mins = now.getUTCHours() * 60 + now.getUTCMinutes(), at = h * 60 + m;
        if (mins < at || mins >= at + 30 || v.lastDay === today || v.sent === today) continue;
        const miss = v.lastDay ? Math.round((new Date(today) - new Date(v.lastDay)) / 864e5) : 0;
        if (miss >= 5 && v.sent && (new Date(today) - new Date(v.sent)) / 864e5 < 3) continue; // после долгого перерыва — реже
        const r = await push(v.sub, env).catch(() => null);
        if (r && (r.status === 404 || r.status === 410)) { await env.SUBS.delete(k.name); continue; }
        await env.SUBS.put(k.name, JSON.stringify({ ...v, sent: today }));
      }
    } while (cursor);
  },
};
