# HayotPlus — локальная сборка и подготовка к запуску
Подготовлено 19.11.2026 по HayotPlus_Yagona_TZ_v3.0.pdf (36 страниц, черновик 17.11.2026).
## Начать здесь

### Локальный запуск

Понадобятся Git, `uv` и Node.js 22.12+ (также подходит Node.js 20.19+ из ветки 20). `uv` установит Python 3.13 при необходимости.

В первом терминале запустите API с учебными данными:

```sh
git clone -b codex/hayotplus-otp-patient-web https://github.com/iceborder/HayotPlus.git
cd HayotPlus
uv run --project backend --locked python backend/demo.py
```

Во втором терминале из папки `HayotPlus` запустите веб-клиент:

```sh
npm --prefix clients/web ci
npm --prefix clients/web run build
npm --prefix clients/web start
```

Откройте [веб-клиент](http://127.0.0.1:8091/) или [Swagger](http://127.0.0.1:8041/docs/). Запуск использует локальную SQLite с учебными данными о воздухе. Страница «Сегодня» показывает модельные значения для Ташкента от Open-Meteo. Для Telegram-прототипа есть [отдельная инструкция](bot/README.md).

### Документация проекта

1. Прочитать AGENTS.md и полный docs/requirements/SOURCE_FULL.md.
2. Изучить docs/DECISIONS.md и docs/START_PLAN.md.
3. Сверяться с визуальным контрактом в MASTER.md.

Стартовый пакет теперь содержит локальный синтетический Django/DRF backend и первые рабочие срезы; это не production-приложение и не заявление о завершённом MVP. Исходные требования не сокращены. Извлечение PDF сохраняет текст, но не графику; оригинал доступен по ссылке в AGENTS.md.

Инструкции по запуску нового веб-клиента и его локального прокси находятся в [clients/web/README.md](clients/web/README.md). Отдельный синтетический API описан в [backend/README.md](backend/README.md). Корневой маршрут Django инициализирует браузерную сессию, а `/assets/openapi.yaml` отдаёт контракт.

Полный локальный прогон: `backend\.venv\Scripts\python.exe infra\verify_release.py --postgres`. [Аудит и условия публичного запуска](docs/RELEASE_READINESS.md) объясняют фактическую готовность, проверки и ограничения. [Карта 79 функций](docs/requirements/FEATURE_STATUS.md) сохраняет разделение этапов.

