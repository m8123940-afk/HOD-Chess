// Регистрация и вход (профили хранятся на этом устройстве)
import { mascotSVG } from './mascot.js';
import { avatarSVG } from './avatar.js';
import { icon, LOGO } from './icons.js';
import { el, $, toast, confirmBox, modal } from './ui.js';
import { sfx, unlockAudio } from './sound.js';
import { speak } from './voice.js';
import * as store from './store.js';

const avatarOf = (id) => { try { return JSON.parse(localStorage.getItem('hod5:' + id)).avatar; } catch { return null; } };
const input = (attrs) => `<input ${attrs} style="font:inherit;font-size:17px;padding:15px 16px;border-radius:14px;border:2px solid var(--line);background:var(--bg2);color:var(--text);outline:none;width:100%">`;

// Приветственный экран, как в Duolingo: «Начать» / «У меня уже есть профиль»
export function showWelcome({ onStart }) {
  const accs = store.accounts().list;
  const root = el(`<div class="onb" style="z-index:240"><div class="onb-body"><div class="onb-inner" style="margin:auto">
    <div class="onb-hero">${mascotSVG('wave', { size: 210 })}<div class="logo" style="justify-content:center">${LOGO}<span class="word">ХОД</span></div>
    <h1 style="font-size:24px">Бесплатный, весёлый и эффективный способ научиться шахматам!</h1></div>
    <button class="btn wide" data-start>Начать</button>
    ${accs.length ? '<button class="btn ghost wide" data-login>У меня уже есть профиль</button>' : ''}
  </div></div></div>`);
  document.body.appendChild(root);
  $('[data-start]', root).onclick = () => { unlockAudio(); sfx.tap(); root.remove(); onStart(); };
  $('[data-login]', root)?.addEventListener('click', () => { sfx.tap(); root.remove(); showLogin({ onBack: () => showWelcome({ onStart }) }); });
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
        localStorage.setItem('hod5:' + store.accounts().active, JSON.stringify(o)); sfx.complete(); location.reload();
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
