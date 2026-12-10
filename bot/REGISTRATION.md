# Бот регистрации HayotPlus

Бот принимает контакт и выдаёт код только для регистрации в обычном браузере. Вход в созданный аккаунт происходит на `/login` по номеру и паролю. Для Mini App используется отдельный вход с собственными настройками.

## Подключение и локальный запуск

1. Владелец открывает [@BotFather](https://t.me/BotFather), выполняет `/newbot` и выбирает отдельное имя пользователя с окончанием `bot`. Можно запретить добавление бота в группы через `/setjoingroups`.
2. Из корня проекта выполните `uv run --project backend --locked python backend/demo.py --init-env`. Команда создаёт `.env` при его отсутствии и заполняет пустой `HAYOTPLUS_SECRET_KEY`. Задайте в корневом `.env` `HAYOTPLUS_REGISTRATION_BOT_USERNAME` (имя без `@`) и `HAYOTPLUS_REGISTRATION_BOT_TOKEN`. Для локальной базы оставьте `HAYOTPLUS_DB=sqlite-demo`. Django, polling и локальный веб-прокси автоматически читают нужные значения из корневого файла. Явно заданные переменные окружения имеют приоритет.
3. Из корня репозитория запустите Django. Локальный launcher применит миграции и подготовит учебные данные о воздухе.

   ```powershell
   uv run --project backend --locked python backend/demo.py
   ```

4. Во втором терминале соберите и запустите веб-клиент. Переменная `VITE_HAYOTPLUS_STATIC_DEMO` должна отсутствовать. Откройте [регистрацию](http://127.0.0.1:8091/register).

   ```powershell
   npm --prefix clients/web ci
   npm --prefix clients/web run build
   npm --prefix clients/web start
   ```

5. В третьем терминале запустите один экземпляр. Команда сверяет имя с `getMe` и остановится, если у бота уже есть webhook. Для нового бота webhook отсутствует. Если бот использовался ранее, владелец снимает его webhook у этого бота до запуска.

   ```powershell
   uv run --project backend --locked python backend/manage.py run_registration_bot
   ```

| Переменная | Где задавать |
| --- | --- |
| `HAYOTPLUS_REGISTRATION_BOT_USERNAME` | Django и polling. Публичное имя отдельного бота. |
| `HAYOTPLUS_REGISTRATION_BOT_TOKEN` | Только polling. Секрет отдельного бота. |
| `HAYOTPLUS_SECRET_KEY` | Одинаковый сохраняемый секрет Django и polling. `--init-env` создаёт ключ в корневом `.env`, если поле пустое. |
| `HAYOTPLUS_DB` | В обоих процессах `sqlite-demo` для локальной SQLite. |
| `HAYOTPLUS_WEB_PORT`, `HAYOTPLUS_API_ORIGIN` | При необходимости для локального прокси Vite-сборки. Откройте сайт по `127.0.0.1`, чтобы origin совпал с настройками локального прокси. |

## ZIP для друга

В копию для передачи включите `.env.example`. После распаковки друг запускает `--init-env`, вводит имя и токен своего бота в созданном `.env` и выполняет шаги запуска выше. У каждой установки своя база и свой бот. Если другу нужен доступ к общему аккаунту и общей базе, отправьте ему ссылку на размещённый HTTPS-сайт. На его компьютере polling тогда не требуется.

## Запуск на сервере

Для HTTPS используется PostgreSQL и общий адрес сайта и API. Заполните `HAYOTPLUS_PRESENTATION_DATABASE_URL`, `HAYOTPLUS_SECRET_KEY` и `HAYOTPLUS_REGISTRATION_BOT_USERNAME` одинаковыми значениями в обоих процессах. На своём сервере значения можно хранить в корневом `.env` с правами `600`. Задайте `HAYOTPLUS_PUBLIC_HOST` без `https://` и укажите в файле `DJANGO_SETTINGS_MODULE=hayotplus.settings_telegram_presentation`. В Render имя сайта берётся из `RENDER_EXTERNAL_HOSTNAME`. `HAYOTPLUS_PRESENTATION_WEB_ROOT` по умолчанию указывает на `clients/web/dist` относительно корня проекта.

```sh
npm --prefix clients/web ci
npm --prefix clients/web run build
uv run --project backend --locked --no-dev python backend/manage.py migrate --noinput --settings=hayotplus.settings_telegram_presentation
uv run --project backend --locked --no-dev --directory backend uvicorn hayotplus.asgi:application --host 127.0.0.1 --port 8041 --no-proxy-headers --no-access-log
```

В отдельном процессе на сервере запустите polling после миграции. Запросы сайта принимает HTTPS reverse proxy, который выставляет `X-Forwarded-Proto: https`. Доступ к порту приложения оставьте только для этого прокси. Используйте прямое соединение с PostgreSQL, чтобы polling мог удерживать сессионную блокировку.

```sh
uv run --project backend --locked --no-dev python backend/manage.py run_registration_bot --settings=hayotplus.settings_presentation
```

Для Render подготовлен отдельный Blueprint `infra/deploy/render-registration.yaml`. Он создаёт HTTPS-сайт, PostgreSQL и один платный Background Worker. В Render указывайте `HAYOTPLUS_REGISTRATION_BOT_USERNAME` для сайта и токен в секретах worker. Ключ Django и подключение к базе выдаются обоим процессам через Blueprint. Если worker стартовал до миграции, перезапустите его после успешного запуска сайта. Для размещения нужен доступ владельца к площадке. [Render Background Workers](https://render.com/docs/background-workers)

У Telegram один получатель `getUpdates` на токен. При переносе бота остановите локальный polling перед первым запуском worker с тем же токеном. Для одновременной работы сервера и ZIP-копии с собственной базой используйте два бота. [Telegram getUpdates](https://core.telegram.org/bots/api#getupdates)

## Проверка и отключение

Для бесплатной презентации Render используется webhook. В сервисе Django задаются `DJANGO_SETTINGS_MODULE=hayotplus.settings_telegram_presentation`, `HAYOTPLUS_REGISTRATION_WEBHOOK=1`, имя и секретный токен отдельного бота. После сборки сайта и готовности `/healthz` запустите из локальной копии с настроенным `.env` `uv run --project backend --locked python backend/manage.py configure_registration_webhook <публичный-хост-без-https>`. Команда сверяет бота и подтверждает адрес в Telegram. Перед переключением остановите локальный polling этого бота. Для возврата к polling снимите webhook через Telegram и снова запустите процесс локально. Бесплатная PostgreSQL Render истекает через 30 дней после создания. Этот вариант предназначен для презентации, для постоянного хранения нужна другая база.

- Тесты с подменой Bot API запускаются командой `uv run --project backend --locked python backend/manage.py test access.test_web_registration --noinput` с локальным окружением Django из шага 2. Проверка гонки выполняется на отдельной тестовой PostgreSQL.
- Для живой проверки владелец вводит свой согласованный тестовый номер Узбекистана на `/register`, открывает ссылку и нажимает «Поделиться номером» в личном чате. Затем вводит код и пароль в той же вкладке, обновляет страницу, выходит и входит на `/login` в чистом профиле браузера. Проверку делайте в отдельной тестовой базе, не публикуя токен и код.
- Чтобы остановить новые регистрации, уберите `HAYOTPLUS_REGISTRATION_BOT_USERNAME` из окружения Django, перезапустите его и остановите polling. Ранее созданные пароли и вход через Mini App продолжают работать. Просроченные заявки и идентификаторы обновлений удаляет polling при запуске и каждые пять минут. При остановленном polling запускайте `run_registration_bot --purge-only` с теми же настройками БД. Для очистки истёкших браузерных сессий используйте Django `clearsessions`.
- При конфликте с ранее созданной учётной записью владелец может воспользоваться существующим способом входа или обратиться в поддержку HayotPlus. Данные старой записи автоматически не меняются. Google остаётся отдельной итерацией.
