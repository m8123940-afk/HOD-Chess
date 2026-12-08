// Регистрация и вход (профили хранятся на этом устройстве)
import { mascotSVG } from './mascot.js';
import { avatarSVG } from './avatar.js';
import { icon, LOGO } from './icons.js';
import { el, $, toast, confirmBox, modal } from './ui.js';
import { sfx, unlockAudio } from './sound.js';
import { speak } from './voice.js';
import * as store from './store.js';
import { GOOGLE_CLIENT_ID } from './config.js';

const avatarOf = (id) => { try { return JSON.parse(localStorage.getItem('hod5:' + id)).avatar; } catch { return null; } };
const input = (attrs) => `<input ${attrs} style="font:inherit;font-size:17px;padding:15px 16px;border-radius:14px;border:2px solid var(--line);background:var(--bg2);color:var(--text);outline:none;width:100%">`;

const G_LOGO = `<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
// Кнопка Google показывается только когда владелец сайта задал GOOGLE_CLIENT_ID (js/config.js). Иначе она не видна.
const GOOGLE_BLOCK = GOOGLE_CLIENT_ID ? `
    <button class="btn-google wide" data-google>${G_LOGO}<span>Продолжить с Google</span></button>
    <p class="muted" style="text-align:center;font-size:13px;margin:-4px 0 4px">Прогресс сохранится в твоём Google Drive и будет одинаковым на телефоне и компьютере</p>
    <div class="or"><span>или</span></div>` : '';
// Приветственный экран: главный способ — Google (если включён), второй — профиль на этом устройстве
export function showWelcome({ onStart }) {
  const accs = store.accounts().list;
  const root = el(`<div class="onb welcome" style="z-index:240"><div class="onb-body"><div class="onb-inner" style="margin:auto">
    <div class="onb-hero">${mascotSVG('wave', { size: 190 })}<div class="logo" style="justify-content:center">${LOGO}<span class="word">ХОД</span></div>
    <h1 style="font-size:23px">Бесплатный, весёлый и эффективный способ научиться шахматам!</h1></div>
    ${GOOGLE_BLOCK}
    <button class="btn wide" data-start>Начать без аккаунта</button>
    <button class="btn ghost wide" data-login>Войти в профиль</button>
  </div></div></div>`);
  document.body.appendChild(root);
  $('[data-start]', root).onclick = () => { unlockAudio(); sfx.tap(); root.remove(); onStart(); };
  $('[data-login]', root).onclick = () => { sfx.tap(); root.remove(); showLogin({ onBack: () => showWelcome({ onStart }) }); };
  const gBtn = $('[data-google]', root);
  if (gBtn) gBtn.onclick = async (e) => {
    unlockAudio(); sfx.tap(); const btn = e.currentTarget;
    const G = await import('./google.js');
    if (!G.googleConfigured()) { toast('Вход через Google ещё не включён владельцем сайта. Пока выбери «Начать без аккаунта».'); return; }
    btn.disabled = true; btn.querySelector('span').textContent = 'Подключаемся к Google…';
    try { await googleLogin(G, { onNew: () => { root.remove(); onStart({ skipRegister: true }); } }); }
    catch (err) { btn.disabled = false; btn.querySelector('span').textContent = 'Продолжить с Google'; toast(/popup|closed/.test(err.message) ? 'Окно Google закрыто' : 'Не удалось войти через Google. Проверь интернет.'); }
  };
}
// Вход через Google: найти профиль на устройстве или в Google Drive, иначе создать новый
export async function googleLogin(G, { onNew } = {}) {
  await G.googleToken();
  const pr = await G.googleProfile();
  const local = store.accounts().list.find(a => a.google && a.google.sub === pr.sub);
  if (local) { await store.login(local.id, ''); location.reload(); return; }
  const remote = await G.driveLoad().catch(() => null);
  await store.createAccount({ username: (pr.email || pr.sub).toLowerCase(), name: pr.given_name || pr.name || 'Шахматист', email: pr.email || '', pin: '' });
  store.updateAccount({ google: { sub: pr.sub, email: pr.email, picture: pr.picture } });
  const id = store.accounts().active;
  if (remote && remote.v === 5) { remote.syncedUpd = remote.upd || 0; localStorage.setItem('hod5:' + id, JSON.stringify(remote)); sfx.complete(); location.reload(); return; }
  sfx.complete(); toast(`Привет, ${pr.given_name || pr.name || 'друг'}! 👋`);
  onNew ? onNew() : location.reload();
}
export function showLogin({ onBack }) {
  const accs = store.accounts().list;
  const root = el(`<div class="onb" style="z-index:240"><div class="lesson-top"><button class="icon-btn" data-back>${icon('back')}</button><div class="lesson-title">Вход</div><div style="width:44px"></div></div>
    <div class="onb-body"><div class="onb-inner"><h2>Выбери профиль</h2>
    ${accs.map(a => `<button class="choice" data-id="${a.id}" style="gap:14px">${avatarSVG(avatarOf(a.id), 52)}<div><div>${a.name}</div><div class="muted" style="font-size:14px">@${a.username}${a.pin ? ' · 🔒 PIN' : ''}</div></div></button>`).join('')}
    <button class="btn blue wide" data-cloud>☁️ Загрузить профиль из облака</button>
    <p class="muted" style="font-size:13px">Профили хранятся на этом устройстве. Чтобы перенести прогресс на другое устройство, используй «Сохранить прогресс» в профиле.</p>
  </div></div></div>`);
  document.body.appendChild(root);
  $('[data-back]', root).onclick = () => { root.remove(); onBack && onBack(); };
  $('[data-cloud]', root).onclick = () => {
    const m = modal(`<h2>Профиль из облака</h2><p class="muted" style="margin:0">Введи логин и PIN, с которыми ты нажимал «Сохранить в облако» на другом устройстве.</p><input data-l placeholder="Логин" class="txt-in"><input data-p placeholder="PIN" type="password" inputmode="numeric" class="txt-in"><button class="btn wide" data-go>Загрузить</button>`);
    $('[data-go]', m.el).onclick = async (e) => {
      const l = $('[data-l]', m.el).value.trim().toLowerCase(), pn = $('[data-p]', m.el).value.trim(); if (!l || !pn) return toast('Введи логин и PIN');
      e.target.disabled = true; e.target.textContent = 'Ищем…';
      try {
        const { syncDown } = await import('./social.js'); const o = await syncDown(l, pn);
        if (!o) { toast('Профиль не найден. Проверь логин и PIN.'); e.target.disabled = false; e.target.textContent = 'Загрузить'; return; }
        const ex = store.accounts().list.find(x => x.username === l);
        if (ex) store.deleteAccount(ex.id);
        await store.createAccount({ username: l, name: o.name || l, email: '', pin: pn });
        o.syncedUpd = o.upd || 0; o.settings = { ...(o.settings || {}), autoSync: true }; localStorage.setItem('hod5:' + store.accounts().active, JSON.stringify(o)); localStorage.setItem('hod_sync_' + store.accounts().active, JSON.stringify({ l, p: pn })); sfx.complete(); location.reload();
      } catch { toast('Нет связи с сервером или неверный PIN'); e.target.disabled = false; e.target.textContent = 'Загрузить'; }
    };
  };
  root.querySelectorAll('[data-id]').forEach(b => b.onclick = async () => {
    const u = accs.find(x => x.id === b.dataset.id); let pin = '';
    if (u.pin) { pin = prompt(`PIN для @${u.username}`) || ''; }
    if (await store.login(u.id, pin)) { sfx.complete(); location.reload(); } else { sfx.wrong(); toast('Неверный PIN'); }
  });
}
// Создание профиля — после опроса, как в Duolingo
export function showRegister({ onDone, canSkip = false }) {
  const s = store.state();
  const root = el(`<div class="onb" style="z-index:240"><div class="onb-body"><div class="onb-inner">
    <div class="speech" style="padding:0">${mascotSVG('cheer', { size: 100 })}<div class="bubble" style="font-size:18px">Создай профиль, чтобы сохранить прогресс и добавлять друзей!</div></div>
    <label class="cap">Имя</label>${input(`data-name maxlength="24" placeholder="Как тебя зовут?" value="${s.name || ''}"`)}
    <label class="cap">Имя пользователя</label>${input('data-user maxlength="20" placeholder="например, mirobid_chess" autocapitalize="off"')}
    <label class="cap">Эл. почта (необязательно)</label>${input('data-mail type="email" placeholder="для будущей синхронизации" autocapitalize="off"')}
    <label class="cap">PIN-код (необязательно)</label>${input('data-pin type="password" inputmode="numeric" maxlength="6" placeholder="4–6 цифр, если устройством пользуются несколько человек"')}
    <p class="muted" style="font-size:13px;margin:0">Регистрация бесплатная. Данные хранятся только на этом устройстве — никуда не отправляются.</p>
    <button class="btn wide" data-ok>Создать профиль</button>
  </div></div></div>`);
  document.body.appendChild(root); speak('Создай профиль, чтобы сохранить прогресс и добавлять друзей!');
  const nameI = $('[data-name]', root), userI = $('[data-user]', root);
  nameI.oninput = () => { if (!userI.dataset.touched) userI.value = translit(nameI.value).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16) + (nameI.value ? Math.floor(Math.random() * 90 + 10) : ''); };
  userI.oninput = () => { userI.dataset.touched = 1; };
  nameI.oninput();
  $('[data-ok]', root).onclick = async () => {
    const name = nameI.value.trim(), username = userI.value.trim().toLowerCase(), pin = $('[data-pin]', root).value.trim();
    if (!name) return toast('Введи имя');
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return toast('Имя пользователя: 3–20 латинских букв, цифр или _');
    if (store.accounts().list.some(a => a.username === username)) return toast('Такое имя пользователя уже есть на устройстве');
    if (pin && !/^\d{4,6}$/.test(pin)) return toast('PIN — 4–6 цифр');
    await store.createAccount({ username, name, email: $('[data-mail]', root).value.trim(), pin });
    sfx.complete(); root.remove(); onDone && onDone();
  };
}
const T = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya', ъ: '', ь: '', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
const translit = (t) => t.toLowerCase().split('').map(c => T[c] ?? c).join('');
