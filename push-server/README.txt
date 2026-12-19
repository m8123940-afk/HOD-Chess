ХОД — push-уведомления, когда приложение закрыто (бесплатно, Cloudflare Workers)
=============================================================================
Всё делается в браузере, без командной строки. ~10 минут.

1. Ключи. Открой push-server/keys.html на компьютере (двойной щелчок) → «Создать ключи».
   Скопируй оба значения в блокнот. Секретный ключ НЕ загружай на GitHub.

2. Cloudflare: зарегистрируйся на dash.cloudflare.com (бесплатно).
   Workers & Pages → Create → Create Worker → имя hod-push → Deploy.
   «Edit code» → удали всё и вставь содержимое push-server/worker.js → Deploy.

3. Хранилище: Storage & Databases → KV → Create namespace «hod-subs».
   Вернись в воркер → Settings → Bindings → Add → KV namespace: имя переменной SUBS, namespace hod-subs.

4. Переменные: Settings → Variables and Secrets:
   VAPID_PUBLIC  (Text)   = публичный ключ из шага 1
   CONTACT       (Text)   = твой email
   VAPID_PRIVATE_JWK (Secret) = секретный ключ из шага 1 (вся строка {…})

5. Расписание: Settings → Triggers → Cron Triggers → Add → */30 * * * *

6. В проекте ХОД открой js/config.js и впиши:
   PUSH_SERVER = 'https://hod-push.<твоё-имя>.workers.dev'
   VAPID_PUBLIC = '<публичный ключ>'
   Загрузи js/config.js на GitHub.

7. В ХОД: Профиль → «Напоминать о занятиях» → выбери время → разреши уведомления.
   С этого момента напоминание придёт в выбранное время, даже если ХОД закрыт
   (Android/ПК — в Chrome/Edge; iPhone — только если ХОД добавлен на экран «Домой», iOS 16.4+).
   Если сегодня уже занимался — сервер напоминание не пришлёт.

Бесплатного тарифа Cloudflare хватает на тысячи пользователей. Без этого сервера напоминания
всё равно работают, но только пока ХОД открыт (или через фоновую синхронизацию Chrome на Android).
