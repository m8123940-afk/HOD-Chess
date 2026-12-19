// Настройки развёртывания. GOOGLE_CLIENT_ID — из Google Cloud Console (OAuth 2.0 Client ID, тип «Веб-приложение»).
// Пока пусто — кнопка «Войти через Google» подскажет, что вход ещё не настроен.
export const GOOGLE_CLIENT_ID = '372388062331-5i9k3khs7bfh2k4t6jnm2rpm4tq6lba5.apps.googleusercontent.com';
// Push-уведомления, когда ХОД закрыт. Заполни после развёртывания сервера из папки push-server/ (см. push-server/README.txt).
// PUSH_SERVER — адрес воркера Cloudflare, например 'https://hod-push.ИМЯ.workers.dev'; VAPID_PUBLIC — публичный ключ из push-server/keys.html.
export const PUSH_SERVER = 'https://hod-push.m8123940.workers.dev';
export const VAPID_PUBLIC = 'BJ00kvNbbYVPpfego3XpObmzYLVjqEEpwQjGrkLZ-F2-sCt8TGEqrPr9Y_NvqzdwFcEHEftkRTQ-BVDN0FHZMJo';
