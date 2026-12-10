# -*- coding: utf-8 -*-
"""HayotPlus — демонстрационный Telegram-бот (только синтетические данные).

Python stdlib + SQLite. Чтение корневого .env доступно с python-dotenv из backend.

Правила (AGENTS.md / ТЗ v3.0, F-7.2):
- Данные только синтетические и явно помеченные; медицинские данные не обрабатываются.
- Экстренная справка бесплатна и не прячется за платой.
- Разовый счёт 19 XTR только через Telegram test endpoint (тестовое окружение Telegram).
- /terms и явное согласие до выставления счёта; precheckout валидирует
  сумму, валюту, пользователя и payload; разблокировка идемпотентна и только
  после successful_payment; refunded_payment снимает доступ.
- Токен читается из HAYOTPLUS_BOT_TOKEN и никогда не выводится и не логируется.

Запуск:
    set HAYOTPLUS_BOT_TOKEN=<token тестового окружения Telegram>
    python bot/main.py
    python bot/main.py --public-demo  # обычный Telegram, без платежей

Офлайн self-test (без сети и токена):
    python bot/main.py --self-test
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

# --- Константы ---------------------------------------------------------------

API_BASE = "https://api.telegram.org"  # переопределяется только для тестов
BOT_DIR = Path(__file__).resolve().parent
DB_PATH = BOT_DIR / "hayotplus_demo.sqlite3"
PUBLIC_DEMO_DB_PATH = BOT_DIR / "hayotplus_public_demo.sqlite3"
PUBLIC_DEMO_METHODS = {"getMe", "getUpdates", "sendMessage", "answerCallbackQuery"}
MINI_APP_URL = "https://hayotplus-presentation-web-bof6.onrender.com/"
MINI_APP_LABELS = {
    "ru": "Открыть HayotPlus",
    "uz": "HayotPlus’ni ochish",
    "en": "Open HayotPlus",
}
PAYMENT_COMMANDS = {"/buy", "/terms", "/paysupport"}
PAYMENT_CALLBACKS = {"consent", "buy_confirm", "menu:terms", "menu:buy", "menu:report"}
PAYMENTS_DISABLED = {
    "ru": "В этой версии оплата отключена. Доступные команды — в /help.",
    "uz": "Bu versiyada to‘lov o‘chirilgan. Buyruqlar ro‘yxati — /help.",
    "en": "Payments are disabled in this demo. See /help for available commands.",
}

TERMS_VERSION = "2026-12-06-demo-v1"
PRICE_STARS = 19  # разовый счёт: 19 XTR (Telegram Stars)
PRICE_AMOUNT = 19  # total_amount для XTR — целое число звёзд
CURRENCY = "XTR"
PAYLOAD_RE = re.compile(r"^unlock_report:(\d+):([0-9a-f]{16})$")

DEMO_MARK = {
    "ru": "⚠️ Демо: синтетические данные, не измерение и не прогноз.",
    "uz": "⚠️ Demo: sintetik ma'lumotlar, o'lchov yoki prognoz emas.",
    "en": "⚠️ Demo: synthetic data, not a measurement or a forecast.",
}

FREE_EMERGENCY = {
    "ru": (
        "🆘 Экстренная помощь всегда бесплатна и доступна без оплаты:\n"
        "• Скорая помощь: 103\n"
        "• Единый номер экстренных служб: 112\n"
        "Сразу звоните в системный номер при угрозе жизни. Бот не ставит "
        "диагноз и не подбирает лечение."
    ),
    "uz": (
        "🆘 Shoshilinch yordam doim bepul va to'lovsiz:\n"
        "• Tez yordam: 103\n"
        "• Yagona favqulodda raqam: 112\n"
        "Hayot uchun xavf bo'lsa darhol tizimli raqamga qo'ng'iroq qiling. "
        "Bot tashxis qo'ymaydi va davolashni tanlamaydi."
    ),
    "en": (
        "🆘 Emergency help is always free of charge:\n"
        "• Ambulance: 103\n"
        "• Unified emergency number: 112\n"
        "Call the system number immediately in a life-threatening situation. "
        "The bot does not diagnose and does not select treatment."
    ),
}

LOCALES = {
    "ru": {
        "choose": "Выберите язык:",
        "lang_saved": "Язык сохранён: русский.",
        "start": (
            "HayotPlus — демонстрационный бот (F-7.2, этап MVP).\n\n"
            "Это прототип: все данные синтетические и явно помечены.\n"
            "Медицинские данные здесь не обрабатываются.\n\n"
            "Команды:\n"
            "/air — воздух (синтетический AQI)\n"
            "/weather — погода (синтетическая)\n"
            "/buy — разовый демо-отчёт (19 XTR, тестовая оплата Telegram)\n"
            "/terms — условия и согласие\n"
            "/paysupport — поддержка оплат\n"
            "/help — справка\n\n"
        ),
        "air": (
            "🌍 Воздух в Ташкенте — {mark}\n"
            "AQI: {aqi} ({category})\n"
            "PM2.5: {pm25} мкг/м³\n"
            "Значение, единица, время и источник: синтетическая демо-модель, "
            "{time} (Asia/Tashkent), quality: {quality}.\n"
            "Это не live-измерение и не прогноз."
        ),
        "weather": (
            "🌤 Погода в Ташкенте — {mark}\n"
            "Температура: {temp} °C\n"
            "Осадки: {precip}\n"
            "Ветер: {wind} м/с\n"
            "Синтетическая демо-модель, {time} (Asia/Tashkent), quality: {quality}.\n"
            "Это не live-наблюдение и не прогноз."
        ),
        "help": (
            "ℹ️ Справка HayotPlus (демо):\n"
            "/start — начать\n"
            "/air — синтетический воздух\n"
            "/weather — синтетическая погода\n"
            "/buy — разовый демо-отчёт, 19 XTR, только тестовая оплата Telegram\n"
            "/terms — условия и согласие на оплату\n"
            "/paysupport — вопросы и возвраты\n"
            "/lang — сменить язык\n\n"
        ),
        "terms": (
            "📜 Условия демо-оплаты (версия {version}):\n"
            "1. Бот — демонстрация, только синтетические данные.\n"
            "2. Разовый платёж 19 XTR открывает демо-отчёт на 7 дней "
            "(синтетический). Оплата — только тестовое окружение Telegram.\n"
            "3. Оплата добровольная; без неё все основные функции доступны.\n"
            "4. Экстренная справка бесплатна всегда.\n"
            "5. Медицинские данные не собираются и не продаются.\n"
            "6. Возврат — через /paysupport.\n\n"
            "Чтобы продолжить, нажмите «Согласен»."
        ),
        "consent_yes": "Согласен",
        "consent_saved": "Согласие сохранено ({version}). Теперь доступно /buy.",
        "consent_needed": "Сначала требуется явное согласие: /terms.",
        "confirm_invoice": "Подтвердить счёт 19 XTR (тестовая оплата)",
        "invoice_note": (
            "Счёт выставлен: 19 XTR, только тестовое окружение Telegram. "
            "Демо-отчёт откроется после успешной оплаты."
        ),
        "invoice_repeat": "Предыдущий счёт требует проверки. Обратитесь в /paysupport.",
        "invoice_title": "HayotPlus: демо-отчёт",
        "invoice_desc": "7-дневный синтетический демо-отчёт (тестовая оплата)",
        "invoice_label": "Демо-отчёт",
        "paid": (
            "✅ Оплата получена (19 XTR, тестовая). Демо-отчёт открыт.\n\n"
            "📊 Демо-отчёт на 7 дней — {mark}\n"
            "День 1: PM2.5 18 мкг/м³ · День 2: 22 · День 3: 15 · День 4: 31 · "
            "День 5: 27 · День 6: 19 · День 7: 14\n"
            "Источник: синтетическая демо-модель, quality: synthetic.\n"
            "Возврат: /paysupport."
        ),
        "paid_dup": "Демо-отчёт уже открыт по этому платежу. Повторного списания нет.",
        "refund": (
            "↩️ Оплата возвращена (тестовое окружение). Демо-отчёт закрыт. "
            "Для проверки предыдущего счёта обратитесь в /paysupport."
        ),
        "paysupport": (
            "💬 Поддержка оплат (демо):\n"
            "• Оплата: 19 XTR, разовая, тестовое окружение Telegram.\n"
            "• Возврат: напишите проблему здесь; в тестовом окружении возврат "
            "выполняется оператором через refundStarPayment.\n"
            "• Возврат не удаляет историю платежа, но закрывает демо-отчёт.\n"
            "• Медицинские данные в платежах не передаются."
        ),
        "precheckout_fail": "Проверка счёта не пройдена. Попробуйте /buy снова.",
        "precheckout_ok": "Ок",
        "unknown": "Неизвестная команда. /help — список команд.",
        "menu_air": "Воздух", "menu_weather": "Погода", "menu_help": "Справка",
        "menu_terms": "Условия", "menu_buy": "Купить · 19 XTR", "menu_report": "Демо-отчёт",
        "checkout_locked": "Счёт уже обрабатывается. Дождитесь результата.",
        "refund_replay": "Доступ после возврата не восстанавливается. Повторного открытия нет.",
        "payment_mismatch": "Платёж не соответствует выставленному счёту. Средства не открыли доступ.",
        "paywall": "Демо-отчёт доступен после разовой оплаты 19 XTR: /terms → /buy.",
        "report": (
            "📊 Демо-отчёт на 7 дней — {mark}\n"
            "День 1: PM2.5 18 мкг/м³ · День 2: 22 · День 3: 15 · День 4: 31 · "
            "День 5: 27 · День 6: 19 · День 7: 14\n"
            "Источник: синтетическая демо-модель, quality: synthetic.\n"
            "Единица: мкг/м³. Возврат: /paysupport."
        ),
    },
    "uz": {
        "choose": "Tilni tanlang:",
        "lang_saved": "Til saqlandi: o'zbek.",
        "start": (
            "HayotPlus — demo bot (F-7.2, MVP bosqichi).\n\n"
            "Bu prototip: barcha ma'lumotlar sintetik va aniq belgilangan.\n"
            "Bu yerda tibbiy ma'lumotlar qayta ishlanmaydi.\n\n"
            "Buyruqlar:\n"
            "/air — havo (sintetik AQI)\n"
            "/weather — ob-havo (sintetik)\n"
            "/buy — bir martalik demo hisobot (19 XTR, Telegram test to'lovi)\n"
            "/terms — shartlar va rozilik\n"
            "/paysupport — to'lovlar yordami\n"
            "/help — ma'lumot\n\n"
        ),
        "air": (
            "🌍 Toshkent havosi — {mark}\n"
            "AQI: {aqi} ({category})\n"
            "PM2.5: {pm25} mkg/m³\n"
            "Qiymat, birlik, vaqt va manba: sintetik demo-model, "
            "{time} (Asia/Tashkent), quality: {quality}.\n"
            "Bu jonli o'lchov yoki prognoz emas."
        ),
        "weather": (
            "🌤 Toshkent ob-havosi — {mark}\n"
            "Harorat: {temp} °C\n"
            "Yog'ingarchilik: {precip}\n"
            "Shamol: {wind} m/s\n"
            "Sintetik demo-model, {time} (Asia/Tashkent), quality: {quality}.\n"
            "Bu jonli kuzatuv yoki prognoz emas."
        ),
        "help": (
            "ℹ️ HayotPlus ma'lumot (demo):\n"
            "/start — boshlash\n"
            "/air — sintetik havo\n"
            "/weather — sintetik ob-havo\n"
            "/buy — bir martalik demo hisobot, 19 XTR, faqat Telegram test to'lovi\n"
            "/terms — shartlar va rozilik\n"
            "/paysupport — savollar va qaytarish\n"
            "/lang — tilni almashtirish\n\n"
        ),
        "terms": (
            "📜 Demo to'lov shartlari (versiya {version}):\n"
            "1. Bot — demo, faqat sintetik ma'lumotlar.\n"
            "2. Bir martalik 19 XTR to'lovi 7 kunlik demo hisobotni ochadi "
            "(sintetik). To'lov — faqat Telegram test muhiti.\n"
            "3. To'lov ixtiyoriy; asosiy funksiyalarsiz ham mavjud.\n"
            "4. Shoshilinch yordam har doim bepul.\n"
            "5. Tibbiy ma'lumotlar yig'ilmaydi va sotilmaydi.\n"
            "6. Qaytarish — /paysupport orqali.\n\n"
            "Davom etish uchun «Roziman» tugmasini bosing."
        ),
        "consent_yes": "Roziman",
        "consent_saved": "Rozilik saqlandi ({version}). Endi /buy mavjud.",
        "consent_needed": "Avval aniq rozilik kerak: /terms.",
        "confirm_invoice": "19 XTR hisobini tasdiqlash (test to'lovi)",
        "invoice_note": (
            "Hisob qoldirildi: 19 XTR, faqat Telegram test muhiti. "
            "Demo hisobot to'lov muvaffaqiyatli bo'lgandan keyin ochiladi."
        ),
        "invoice_repeat": "Oldingi hisob tekshirilishi kerak. /paysupport ga murojaat qiling.",
        "invoice_title": "HayotPlus: demo hisobot",
        "invoice_desc": "7 kunlik sintetik demo hisobot (test to'lovi)",
        "invoice_label": "Demo hisobot",
        "paid": (
            "✅ To'lov qabul qilindi (19 XTR, test). Demo hisobot ochildi.\n\n"
            "📊 7 kunlik demo hisobot — {mark}\n"
            "1-kun: PM2.5 18 mkg/m³ · 2-kun: 22 · 3-kun: 15 · 4-kun: 31 · "
            "5-kun: 27 · 6-kun: 19 · 7-kun: 14\n"
            "Manba: sintetik demo-model, quality: synthetic.\n"
            "Qaytarish: /paysupport."
        ),
        "paid_dup": "Bu to'lov bo'yicha demo hisobot allaqachon ochilgan. Qayta yechish yo'q.",
        "refund": (
            "↩️ To'lov qaytarildi (test muhiti). Demo hisobot yopildi. "
            "Oldingi hisobni tekshirish uchun /paysupport ga murojaat qiling."
        ),
        "paysupport": (
            "💬 To'lovlar yordami (demo):\n"
            "• To'lov: 19 XTR, bir martalik, Telegram test muhiti.\n"
            "• Qaytarish: muammoni shu yerda yozing; test muhitida qaytarishni "
            "operator refundStarPayment orqali bajaradi.\n"
            "• Qaytarish to'lov tarixini o'chirmaydi, lekin demo hisobotni yopadi.\n"
            "• To'lovlarda tibbiy ma'lumotlar uzatilmaydi."
        ),
        "precheckout_fail": "Hisob tekshiruvi o'tmadi. /buy ni qayta bosing.",
        "precheckout_ok": "Ok",
        "unknown": "Noma'lum buyruq. /help — buyruqlar ro'yxati.",
        "menu_air": "Havo", "menu_weather": "Ob-havo", "menu_help": "Ma'lumot",
        "menu_terms": "Shartlar", "menu_buy": "Sotib olish · 19 XTR", "menu_report": "Demo hisobot",
        "checkout_locked": "Hisob allaqachon tekshirilmoqda. Natijani kutib turing.",
        "refund_replay": "Qaytarilgandan keyin kirish tiklanmaydi. Qayta ochish yo'q.",
        "payment_mismatch": "To'lov qoldirilgan hisobga mos emas. Kirish ochilmadi.",
        "paywall": "Demo hisobot 19 XTR bir martalik to'lovdan keyin: /terms → /buy.",
        "report": (
            "📊 7 kunlik demo hisobot — {mark}\n"
            "1-kun: PM2.5 18 mkg/m³ · 2-kun: 22 · 3-kun: 15 · 4-kun: 31 · "
            "5-kun: 27 · 6-kun: 19 · 7-kun: 14\n"
            "Manba: sintetik demo-model, quality: synthetic.\n"
            "Birlik: mkg/m³. Qaytarish: /paysupport."
        ),
    },
    "en": {
        "choose": "Choose a language:",
        "lang_saved": "Language saved: English.",
        "start": (
            "HayotPlus — demonstration bot (F-7.2, MVP stage).\n\n"
            "This is a prototype: all data is synthetic and clearly labeled.\n"
            "No medical data is processed here.\n\n"
            "Commands:\n"
            "/air — air quality (synthetic AQI)\n"
            "/weather — weather (synthetic)\n"
            "/buy — one-time demo report (19 XTR, Telegram test payment)\n"
            "/terms — terms and consent\n"
            "/paysupport — payment support\n"
            "/help — help\n\n"
        ),
        "air": (
            "🌍 Air in Tashkent — {mark}\n"
            "AQI: {aqi} ({category})\n"
            "PM2.5: {pm25} µg/m³\n"
            "Value, unit, time and source: synthetic demo model, "
            "{time} (Asia/Tashkent), quality: {quality}.\n"
            "This is not a live measurement or a forecast."
        ),
        "weather": (
            "🌤 Weather in Tashkent — {mark}\n"
            "Temperature: {temp} °C\n"
            "Precipitation: {precip}\n"
            "Wind: {wind} m/s\n"
            "Synthetic demo model, {time} (Asia/Tashkent), quality: {quality}.\n"
            "This is not a live observation or a forecast."
        ),
        "help": (
            "ℹ️ HayotPlus help (demo):\n"
            "/start — get started\n"
            "/air — synthetic air\n"
            "/weather — synthetic weather\n"
            "/buy — one-time demo report, 19 XTR, Telegram test payment only\n"
            "/terms — terms and payment consent\n"
            "/paysupport — questions and refunds\n"
            "/lang — change language\n\n"
        ),
        "terms": (
            "📜 Demo payment terms (version {version}):\n"
            "1. The bot is a demonstration with synthetic data only.\n"
            "2. A one-time 19 XTR payment opens a 7-day demo report "
            "(synthetic). Payment runs in the Telegram test environment only.\n"
            "3. Payment is voluntary; all core features work without it.\n"
            "4. Emergency help is always free.\n"
            "5. No medical data is collected or sold.\n"
            "6. Refunds — via /paysupport.\n\n"
            "Press «I agree» to continue."
        ),
        "consent_yes": "I agree",
        "consent_saved": "Consent saved ({version}). /buy is now available.",
        "consent_needed": "Explicit consent is required first: /terms.",
        "confirm_invoice": "Confirm the 19 XTR invoice (test payment)",
        "invoice_note": (
            "Invoice sent: 19 XTR, Telegram test environment only. "
            "The demo report opens after a successful payment."
        ),
        "invoice_repeat": "The previous invoice needs review. Contact /paysupport.",
        "invoice_title": "HayotPlus: demo report",
        "invoice_desc": "7-day synthetic demo report (test payment)",
        "invoice_label": "Demo report",
        "paid": (
            "✅ Payment received (19 XTR, test). Demo report unlocked.\n\n"
            "📊 7-day demo report — {mark}\n"
            "Day 1: PM2.5 18 µg/m³ · Day 2: 22 · Day 3: 15 · Day 4: 31 · "
            "Day 5: 27 · Day 6: 19 · Day 7: 14\n"
            "Source: synthetic demo model, quality: synthetic.\n"
            "Refund: /paysupport."
        ),
        "paid_dup": "The demo report is already open for this payment. No double charge.",
        "refund": (
            "↩️ Payment refunded (test environment). Demo report closed. "
            "Contact /paysupport to review the previous invoice."
        ),
        "paysupport": (
            "💬 Payment support (demo):\n"
            "• Payment: 19 XTR, one-time, Telegram test environment.\n"
            "• Refund: describe the issue here; in the test environment the "
            "operator issues it via refundStarPayment.\n"
            "• A refund keeps the payment history but closes the demo report.\n"
            "• No medical data is transmitted in payments."
        ),
        "precheckout_fail": "Invoice validation failed. Please try /buy again.",
        "precheckout_ok": "Ok",
        "unknown": "Unknown command. /help lists commands.",
        "menu_air": "Air", "menu_weather": "Weather", "menu_help": "Help",
        "menu_terms": "Terms", "menu_buy": "Buy · 19 XTR", "menu_report": "Demo report",
        "checkout_locked": "An invoice is already being processed. Please wait.",
        "refund_replay": "Access is not restored after a refund. There is nothing to reopen.",
        "payment_mismatch": "The payment does not match the issued invoice. Access was not opened.",
        "paywall": "The demo report is available after a one-time 19 XTR payment: /terms → /buy.",
        "report": (
            "📊 7-day demo report — {mark}\n"
            "Day 1: PM2.5 18 µg/m³ · Day 2: 22 · Day 3: 15 · Day 4: 31 · "
            "Day 5: 27 · Day 6: 19 · Day 7: 14\n"
            "Source: synthetic demo model, quality: synthetic.\n"
            "Unit: µg/m³. Refund: /paysupport."
        ),
    },
}

# Единый список команд для всех локалей (равномерные экраны).
COMMANDS = ("/start", "/air", "/weather", "/buy", "/terms", "/paysupport", "/help", "/lang")

AIR_CATEGORIES = {
    "ru": ("Умеренно", "Плохо"),
    "uz": ("O'rtacha", "Yomon"),
    "en": ("Moderate", "Poor"),
}

SYNTHETIC_AIR = {"aqi": 87, "pm25": 18, "quality": "synthetic"}
SYNTHETIC_WEATHER = {"temp": 9, "precip": {"ru": "нет", "uz": "yo'q", "en": "none"}, "wind": 3, "quality": "synthetic"}


def tashkent_time() -> str:
    """Локальное время Asia/Tashkent (UTC+5) без внешних библиотек."""
    utc = time.gmtime(time.time() + 5 * 3600)
    return "%04d-%02d-%02d %02d:%02d" % (utc.tm_year, utc.tm_mon, utc.tm_mday, utc.tm_hour, utc.tm_min)


# --- Хранилище (SQLite) ------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    tg_id INTEGER PRIMARY KEY,
    locale TEXT NOT NULL DEFAULT 'ru',
    consent_version TEXT,
    consent_at INTEGER,
    unlocked INTEGER NOT NULL DEFAULT 0,
    unlocked_charge_id TEXT,
    last_invoice_payload TEXT,
    checkout_reserved INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS payments (
    charge_id TEXT PRIMARY KEY,
    tg_id INTEGER NOT NULL,
    payload TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS refunds (
    charge_id TEXT PRIMARY KEY,
    tg_id INTEGER NOT NULL,
    refunded_at INTEGER NOT NULL
);
"""


class Store:
    """SQLite-хранилище. Все операции идемпотентны по уникальным ключам."""

    def __init__(self, path: Path = DB_PATH) -> None:
        self.conn = sqlite3.connect(str(path))
        self.conn.executescript(SCHEMA)
        columns = {row[1] for row in self.conn.execute("PRAGMA table_info(users)")}
        if "checkout_query_id" not in columns:
            self.conn.execute("ALTER TABLE users ADD COLUMN checkout_query_id TEXT")
        self.conn.commit()

    def close(self) -> None:
        self.conn.close()

    def ensure_user(self, tg_id: int, locale: str | None = None) -> str:
        with self.conn:
            row = self.conn.execute("SELECT locale FROM users WHERE tg_id=?", (tg_id,)).fetchone()
            if row is None:
                self.conn.execute("INSERT INTO users (tg_id, locale) VALUES (?, ?)", (tg_id, locale or "ru"))
                return locale or "ru"
            if locale and locale != row[0]:
                self.conn.execute("UPDATE users SET locale=? WHERE tg_id=?", (locale, tg_id))
                return locale
            return row[0]

    def get_locale(self, tg_id: int) -> str:
        row = self.conn.execute("SELECT locale FROM users WHERE tg_id=?", (tg_id,)).fetchone()
        return row[0] if row else "ru"

    def set_consent(self, tg_id: int, version: str) -> None:
        with self.conn:
            self.conn.execute(
                "UPDATE users SET consent_version=?, consent_at=? WHERE tg_id=?",
                (version, int(time.time()), tg_id),
            )

    def has_consent(self, tg_id: int) -> bool:
        row = self.conn.execute(
            "SELECT consent_version FROM users WHERE tg_id=?", (tg_id,)
        ).fetchone()
        return bool(row and row[0] == TERMS_VERSION)

    def set_invoice(self, tg_id: int, payload: str) -> bool:
        """Сохраняет payload выданного счёта. Атомарно запрещает новое выставление
        при активном резерве checkout или уже открытом доступе: payload не
        перезаписывается и checkout_reserved не сбрасывается во время одобренного
        checkout. False — счёт уже активен, checkout зарезервирован или доступ открыт."""
        with self.conn:
            row = self.conn.execute(
                "SELECT last_invoice_payload, checkout_reserved, unlocked FROM users WHERE tg_id=?",
                (tg_id,),
            ).fetchone()
            if row is None:
                return False
            if row[0] and not self.conn.execute(
                "SELECT 1 FROM payments p JOIN refunds r ON r.charge_id=p.charge_id "
                "WHERE p.tg_id=? AND p.payload=?", (tg_id, row[0])
            ).fetchone():
                return False  # неопределённый счёт нельзя заменить
            if row[1] or row[2]:
                return False  # checkout уже идёт или доступ уже открыт — новый счёт запрещён
            cur = self.conn.execute(
                "UPDATE users SET last_invoice_payload=? WHERE tg_id=? AND checkout_reserved=0 AND unlocked=0 "
                "AND last_invoice_payload IS ?",
                (payload, tg_id, row[0]),
            )
            return cur.rowcount == 1

    def has_invoice(self, tg_id: int, payload: str) -> bool:
        row = self.conn.execute(
            "SELECT last_invoice_payload FROM users WHERE tg_id=?", (tg_id,)
        ).fetchone()
        return bool(row and row[0] == payload)

    def reserve_checkout(self, tg_id: int, payload: str, query_id: str) -> bool:
        """Атомарно резервирует один checkout на пользователя: только при сохранённом
        payload выданного счёта, действующем согласии, отсутствии доступа и свободном
        резерве. Второй checkout не разрешается."""
        with self.conn:
            cur = self.conn.execute(
                "UPDATE users SET checkout_reserved=1, checkout_query_id=? WHERE tg_id=? AND last_invoice_payload=? "
                "AND checkout_reserved=0 AND consent_version=? AND unlocked=0",
                (query_id, tg_id, payload, TERMS_VERSION),
            )
            if cur.rowcount == 1:
                return True
            return self.conn.execute(
                "SELECT 1 FROM users WHERE tg_id=? AND last_invoice_payload=? "
                "AND checkout_reserved=1 AND checkout_query_id=? AND consent_version=? AND unlocked=0",
                (tg_id, payload, query_id, TERMS_VERSION),
            ).fetchone() is not None

    def clear_checkout(self, tg_id: int) -> None:
        with self.conn:
            self.conn.execute("UPDATE users SET checkout_reserved=0 WHERE tg_id=?", (tg_id,))

    def finalize_payment(self, tg_id: int, charge_id: str, payload: str,
                         amount: int, currency: str) -> str:
        """Атомарно записывает оплату и открывает доступ. Возвращает:
        ok | dup | refund_replay | unknown | invalid.
        Повтор successful_payment после возврата доступ не восстанавливает."""
        if not charge_id:
            return "invalid"
        with self.conn:
            row = self.conn.execute(
                "SELECT unlocked, unlocked_charge_id, last_invoice_payload FROM users WHERE tg_id=?",
                (tg_id,),
            ).fetchone()
            replay = self.conn.execute(
                "SELECT 1 FROM refunds WHERE charge_id=? AND tg_id=?", (charge_id, tg_id)
            ).fetchone()
            if replay:
                return "refund_replay"
            if not row or row[2] != payload:
                return "unknown"  # платёж не соответствует ранее выданному счёту
            existing = self.conn.execute(
                "SELECT tg_id, payload, amount, currency FROM payments WHERE charge_id=?", (charge_id,)
            ).fetchone()
            if existing and existing != (tg_id, payload, amount, currency):
                return "invalid"
            self.conn.execute(
                "INSERT OR IGNORE INTO payments (charge_id, tg_id, payload, amount, currency, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (charge_id, tg_id, payload, amount, currency, int(time.time())),
            )
            if row[0] and row[1] == charge_id:
                return "dup"
            self.conn.execute(
                "UPDATE users SET unlocked=1, unlocked_charge_id=?, checkout_reserved=0 WHERE tg_id=?",
                (charge_id, tg_id),
            )
            return "ok"

    def record_payment(self, tg_id: int, charge_id: str, payload: str, amount: int, currency: str) -> None:
        with self.conn:
            self.conn.execute(
                "INSERT OR IGNORE INTO payments (charge_id, tg_id, payload, amount, currency, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (charge_id, tg_id, payload, amount, currency, int(time.time())),
            )

    def is_refunded(self, charge_id: str) -> bool:
        return self.conn.execute("SELECT 1 FROM refunds WHERE charge_id=?", (charge_id,)).fetchone() is not None

    def apply_refund(self, tg_id: int, charge_id: str) -> bool:
        """Идемпотентная обработка refunded_payment. Валидирует существующий charge_id
        и владельца. True — возврат новый."""
        if not charge_id:
            return False
        with self.conn:
            if self.is_refunded(charge_id):
                return False
            owner = self.conn.execute(
                "SELECT tg_id FROM payments WHERE charge_id=?", (charge_id,)
            ).fetchone()
            if not owner or owner[0] != tg_id:
                return False  # неизвестный charge_id или чужой платёж
            self.conn.execute("INSERT INTO refunds (charge_id, tg_id, refunded_at) VALUES (?, ?, ?)",
                              (charge_id, tg_id, int(time.time())))
            self.conn.execute(
                "UPDATE users SET unlocked=0, unlocked_charge_id=NULL, checkout_reserved=0, "
                "checkout_query_id=NULL "
                "WHERE tg_id=? AND unlocked_charge_id=?", (tg_id, charge_id),
            )
            return True


# --- Telegram API ------------------------------------------------------------

def bot_url(api_base: str, token: str, method: str, *, public_demo: bool = False) -> str:
    prefix = "" if public_demo else "test/"
    return f"{api_base}/bot{token}/{prefix}{method}"


class TelegramClient:
    """Минимальный клиент Bot API с ограниченным набором методов для публичного демо."""

    def __init__(self, token: str, api_base: str = API_BASE, *, public_demo: bool = False) -> None:
        self.token = token
        self.api_base = api_base
        self.public_demo = public_demo

    def call(self, method: str, **params):
        if self.public_demo and method not in PUBLIC_DEMO_METHODS:
            raise RuntimeError("This Bot API method is disabled in the public demo.")
        url = bot_url(self.api_base, self.token, method, public_demo=self.public_demo)
        data = json.dumps(params).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=35) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            # тело ошибки может содержать токен в url — не выводим его
            raise RuntimeError("Telegram API error: HTTP %s on %s" % (exc.code, method)) from exc
        except (urllib.error.URLError, TimeoutError) as exc:
            raise RuntimeError("Telegram API connection failed on %s" % method) from exc
        if not body.get("ok"):
            raise RuntimeError("Telegram API rejected %s" % method)
        return body.get("result")

    def send(self, chat_id: int, text: str, reply_markup: dict | None = None) -> None:
        params = {"chat_id": chat_id, "text": text}
        if reply_markup:
            params["reply_markup"] = reply_markup
        self.call("sendMessage", **params)

    def answer_precheckout(self, query_id: str, ok: bool, error_message: str | None = None) -> None:
        params = {"pre_checkout_query_id": query_id, "ok": ok}
        if error_message:
            params["error_message"] = error_message
        self.call("answerPreCheckoutQuery", **params)

    def refund(self, user_id: int, charge_id: str) -> None:
        """Возврат Stars только оператором поддержки (тестовое окружение)."""
        self.call("refundStarPayment", user_id=user_id, telegram_payment_charge_id=charge_id)


# --- Обработка обновлений ----------------------------------------------------

def build_invoice_payload(tg_id: int, nonce: str) -> str:
    return "unlock_report:%d:%s" % (tg_id, nonce)


def validate_precheckout(payload: str, from_id: int, currency: str, total_amount: int) -> bool:
    """Валидация суммы/валюты/пользователя/payload (BR-10-подобная целостность)."""
    match = PAYLOAD_RE.match(payload)
    if not match:
        return False
    if int(match.group(1)) != from_id:
        return False
    if currency != CURRENCY or total_amount != PRICE_AMOUNT:
        return False
    return True


def language_keyboard() -> dict:
    return {"inline_keyboard": [[
        {"text": "Русский", "callback_data": "lang:ru"},
        {"text": "O'zbek", "callback_data": "lang:uz"},
        {"text": "English", "callback_data": "lang:en"},
    ]]}


def mini_app_row(locale: str) -> list[dict]:
    url = os.environ.get("HAYOTPLUS_MINI_APP_URL", MINI_APP_URL).strip()
    return [{"text": MINI_APP_LABELS[locale], "web_app": {"url": url}}]


def consent_keyboard(locale: str) -> dict:
    return {"inline_keyboard": [[
        {"text": LOCALES[locale]["consent_yes"], "callback_data": "consent"},
    ]]}


def confirm_keyboard(locale: str) -> dict:
    return {"inline_keyboard": [[
        {"text": LOCALES[locale]["confirm_invoice"], "callback_data": "buy_confirm"},
    ]]}


def render_air(locale: str) -> str:
    loc = LOCALES[locale]
    category = AIR_CATEGORIES[locale][0]
    return loc["air"].format(
        mark=DEMO_MARK[locale], aqi=SYNTHETIC_AIR["aqi"], category=category,
        pm25=SYNTHETIC_AIR["pm25"], time=tashkent_time(), quality=SYNTHETIC_AIR["quality"],
    )


def render_weather(locale: str) -> str:
    loc = LOCALES[locale]
    return loc["weather"].format(
        mark=DEMO_MARK[locale], temp=SYNTHETIC_WEATHER["temp"],
        precip=SYNTHETIC_WEATHER["precip"][locale], wind=SYNTHETIC_WEATHER["wind"],
        time=tashkent_time(), quality=SYNTHETIC_WEATHER["quality"],
    )


class DemoBot:
    """Логика бота, отделённая от транспорта — работает офлайн в self-test."""

    def __init__(self, store: Store, client: TelegramClient | None = None, *, public_demo: bool = False) -> None:
        self.store = store
        self.client = client
        self.public_demo = public_demo

    def command_help(self, locale: str, section: str) -> str:
        text = LOCALES[locale][section]
        if self.public_demo:
            text = "".join(line for line in text.splitlines(keepends=True)
                           if line.partition(" ")[0] not in PAYMENT_COMMANDS)
        return text + FREE_EMERGENCY[locale]

    def menu_keyboard(self, locale: str, tg_id: int) -> dict:
        """Постоянное inline-меню разделов. Платный раздел появляется после покупки."""
        loc = LOCALES[locale]
        keyboard = [[{"text": loc["menu_air"], "callback_data": "menu:air"},
                     {"text": loc["menu_weather"], "callback_data": "menu:weather"},
                     {"text": loc["menu_help"], "callback_data": "menu:help"}]]
        if self.public_demo:
            keyboard.insert(0, mini_app_row(locale))
            return {"inline_keyboard": keyboard}
        row = self.store.conn.execute(
            "SELECT unlocked FROM users WHERE tg_id=?", (tg_id,)).fetchone()
        unlocked = bool(row and row[0])
        paid_row = {"text": loc["menu_report"] if unlocked else loc["menu_buy"],
                    "callback_data": "menu:report" if unlocked else "menu:buy"}
        keyboard.append([paid_row, {"text": loc["menu_terms"], "callback_data": "menu:terms"}])
        return {"inline_keyboard": keyboard}

    def send(self, chat_id: int, text: str, reply_markup: dict | None = None) -> None:
        if self.client is not None:
            # Без явной клавиатуры передаётся постоянное inline-меню разделов.
            if reply_markup is None:
                reply_markup = self.menu_keyboard(
                    self.store.get_locale(chat_id), chat_id)
            self.client.send(chat_id, text, reply_markup)

    def send_invoice(self, chat_id: int, tg_id: int) -> None:
        locale = self.store.get_locale(tg_id)
        nonce = "%016x" % (int(time.time() * 1000) & 0xFFFFFFFFFFFFFFFF)
        payload = build_invoice_payload(tg_id, nonce)
        if not self.store.set_invoice(tg_id, payload):
            self.send(chat_id, LOCALES[locale]["invoice_repeat"])
            return
        if self.client is not None:
            loc = LOCALES[self.store.get_locale(tg_id)]
            self.client.call(
                "sendInvoice",
                chat_id=chat_id,
                title=loc["invoice_title"],
                description=loc["invoice_desc"],
                payload=payload,
                currency=CURRENCY,
                prices=[{"label": loc["invoice_label"], "amount": PRICE_AMOUNT}],
            )
        self.send(chat_id, LOCALES[locale]["invoice_note"])

    # --- Маршруты обновлений ---

    def handle_message(self, msg: dict) -> None:
        chat = msg.get("chat", {})
        if chat.get("type") != "private":
            return  # обрабатываем только личные чаты
        chat_id = chat["id"]
        from_id = msg["from"]["id"]
        text = (msg.get("text") or "").strip().lower().partition(" ")[0].partition("@")[0]
        locale = self.store.ensure_user(from_id)
        loc = LOCALES[locale]

        if text == "/start":
            keyboard = language_keyboard()
            if self.public_demo:
                keyboard["inline_keyboard"].insert(0, mini_app_row(locale))
            self.send(chat_id, self.command_help(locale, "start"), keyboard)
            if self.client is not None and self.public_demo:
                print("Ответ на /start отправлен.", flush=True)
        elif text == "/lang":
            self.send(chat_id, loc["choose"], language_keyboard())
        elif text == "/air":
            self.send(chat_id, render_air(locale))
        elif text == "/weather":
            self.send(chat_id, render_weather(locale))
        elif text == "/help":
            self.send(chat_id, self.command_help(locale, "help"))
        elif self.public_demo and text in PAYMENT_COMMANDS:
            self.send(chat_id, PAYMENTS_DISABLED[locale])
        elif text == "/terms":
            self.send(chat_id, loc["terms"].format(version=TERMS_VERSION), consent_keyboard(locale))
        elif text == "/paysupport":
            self.send(chat_id, loc["paysupport"])
        elif text == "/buy":
            if not self.store.has_consent(from_id):
                self.send(chat_id, loc["consent_needed"])
                self.send(chat_id, loc["terms"].format(version=TERMS_VERSION), consent_keyboard(locale))
                return
            if self.store.conn.execute("SELECT unlocked FROM users WHERE tg_id=?", (from_id,)).fetchone()[0]:
                self.send(chat_id, loc["report"].format(mark=DEMO_MARK[locale]))
                return
            self.send(chat_id, loc["invoice_note"], confirm_keyboard(locale))
        elif text.startswith("/"):
            self.send(chat_id, loc["unknown"])

    def handle_callback(self, query: dict) -> None:
        from_id = query["from"]["id"]
        chat = (query.get("message") or {}).get("chat") or {}
        if chat.get("type") != "private":
            return
        chat_id = chat["id"]
        data = query.get("data", "")
        locale = self.store.ensure_user(from_id)
        loc = LOCALES[locale]
        if self.public_demo and data in PAYMENT_CALLBACKS:
            self.send(chat_id, PAYMENTS_DISABLED[locale])
        elif data.startswith("lang:"):
            new_locale = data.split(":", 1)[1]
            if new_locale in LOCALES:
                self.store.ensure_user(from_id, new_locale)
                self.send(chat_id, LOCALES[new_locale]["lang_saved"])
        elif data == "consent":
            self.store.set_consent(from_id, TERMS_VERSION)
            self.send(chat_id, loc["consent_saved"].format(version=TERMS_VERSION))
        elif data == "buy_confirm":
            # явное подтверждение перед выставлением счёта
            if not self.store.has_consent(from_id):
                self.send(chat_id, loc["consent_needed"])
                return
            self.send_invoice(chat_id, from_id)
        elif data == "menu:air":
            self.send(chat_id, render_air(locale))
        elif data == "menu:weather":
            self.send(chat_id, render_weather(locale))
        elif data == "menu:help":
            self.send(chat_id, self.command_help(locale, "help"))
        elif data == "menu:terms":
            self.send(chat_id, loc["terms"].format(version=TERMS_VERSION), consent_keyboard(locale))
        elif data == "menu:buy":
            if not self.store.has_consent(from_id):
                self.send(chat_id, loc["consent_needed"])
            else:
                self.send(chat_id, loc["invoice_note"], confirm_keyboard(locale))
        elif data == "menu:report":
            row = self.store.conn.execute(
                "SELECT unlocked FROM users WHERE tg_id=?", (from_id,)).fetchone()
            if row and row[0]:
                self.send(chat_id, loc["report"].format(mark=DEMO_MARK[locale]))
            else:
                self.send(chat_id, loc["paywall"])
        if self.client is not None:
            self.client.call("answerCallbackQuery", callback_query_id=query["id"])

    def handle_pre_checkout(self, query: dict) -> None:
        from_id = query["from"]["id"]
        locale = self.store.get_locale(from_id)
        payload = query.get("invoice_payload", "")
        ok = validate_precheckout(
            payload, from_id, query.get("currency", ""), int(query.get("total_amount", -1)),
        ) and self.store.has_consent(from_id) and self.store.has_invoice(from_id, payload) \
            and self.store.reserve_checkout(from_id, payload, query["id"])
        if ok:
            self.answer_precheckout(query["id"], True)
        else:
            self.answer_precheckout(query["id"], False, LOCALES[locale]["precheckout_fail"])

    def answer_precheckout(self, query_id: str, ok: bool, error_message: str | None = None) -> None:
        if self.client is not None:
            self.client.answer_precheckout(query_id, ok, error_message)

    def handle_successful_payment(self, msg: dict) -> None:
        pay = msg.get("successful_payment", {})
        chat = msg.get("chat", {})
        if chat.get("type") != "private":
            return
        from_id = (msg.get("from") or {}).get("id", chat.get("id"))
        chat_id = chat["id"]
        locale = self.store.get_locale(from_id)
        charge_id = pay.get("telegram_payment_charge_id", "")
        payload = pay.get("invoice_payload", "")
        if not validate_precheckout(payload, from_id, pay.get("currency", ""), int(pay.get("total_amount", -1))):
            # несоответствие суммы/валюты/payload — доступ не открываем
            self.send(chat_id, LOCALES[locale]["payment_mismatch"])
            return
        status = self.store.finalize_payment(
            from_id, charge_id, payload, int(pay.get("total_amount", 0)), pay.get("currency", CURRENCY))
        if status == "ok":
            self.send(chat_id, LOCALES[locale]["paid"].format(mark=DEMO_MARK[locale]))
        elif status == "dup":
            self.send(chat_id, LOCALES[locale]["paid_dup"])
        elif status == "refund_replay":
            self.send(chat_id, LOCALES[locale]["refund_replay"])
        else:
            self.send(chat_id, LOCALES[locale]["payment_mismatch"])

    def handle_refunded_payment(self, msg: dict) -> None:
        pay = msg.get("refunded_payment", {})
        chat = msg.get("chat", {})
        if chat.get("type") != "private":
            return
        # Telegram может прислать refunded_payment без from — берём id приватного чата.
        tg_id = (msg.get("from") or {}).get("id", chat.get("id"))
        chat_id = chat["id"]
        locale = self.store.get_locale(tg_id)
        if self.store.apply_refund(tg_id, pay.get("telegram_payment_charge_id", "")):
            self.send(chat_id, LOCALES[locale]["refund"])

    def handle_update(self, update: dict) -> None:
        if "pre_checkout_query" in update:
            if not self.public_demo:
                self.handle_pre_checkout(update["pre_checkout_query"])
            return
        if "message" in update:
            msg = update["message"]
            if "successful_payment" in msg:
                if not self.public_demo:
                    self.handle_successful_payment(msg)
            elif "refunded_payment" in msg:
                if not self.public_demo:
                    self.handle_refunded_payment(msg)
            elif "text" in msg and "from" in msg:
                self.handle_message(msg)
            return
        if "callback_query" in update:
            self.handle_callback(update["callback_query"])


# --- Опрос -------------------------------------------------------------------


# --- Опрос -------------------------------------------------------------------

def process_updates(bot: DemoBot, updates: list, offset: int) -> tuple[int, bool]:
    for update in updates:
        try:
            bot.handle_update(update)
        except Exception:  # Только метаданные, без payload и секретов.
            print("update handling error: update_id=%s; retry pending" % update.get("update_id"), file=sys.stderr)
            return offset, False
        offset = update["update_id"] + 1
    return offset, True


def poll_loop(bot: DemoBot, client: TelegramClient) -> None:
    offset = 0
    allowed_updates = ["message", "callback_query"]
    if not bot.public_demo:
        allowed_updates.append("pre_checkout_query")
    last_error = None
    while True:
        try:
            updates = client.call("getUpdates", timeout=30, offset=offset, allowed_updates=allowed_updates) or []
            last_error = None
        except RuntimeError as exc:
            if str(exc) != last_error:
                last_error = str(exc)
                print(last_error, file=sys.stderr, flush=True)
            time.sleep(3)  # сетевая ошибка — повтор без вывода токена
            continue
        offset, success = process_updates(bot, updates, offset)
        if not success:
            time.sleep(3)


# --- Офлайн self-test --------------------------------------------------------

class CaptureBot(DemoBot):
    """Замена транспорта для self-test: собирает сообщения и клавиатуры в память."""

    def __init__(self, store: Store, *, public_demo: bool = False) -> None:
        super().__init__(store, public_demo=public_demo)
        self.sent: list[str] = []
        self.marks: list[dict | None] = []
        self.invoices: list[dict] = []
        self.precheckout_answers: list[tuple[str, bool, str | None]] = []
        self.refunds: list[tuple[int, str]] = []

    def send(self, chat_id: int, text: str, reply_markup: dict | None = None) -> None:
        if reply_markup is None:
            reply_markup = self.menu_keyboard(self.store.get_locale(chat_id), chat_id)
        self.sent.append(text)
        self.marks.append(reply_markup)

    def send_invoice(self, chat_id: int, tg_id: int) -> None:  # noqa: D102 — упрощено для теста
        locale = self.store.get_locale(tg_id)
        payload = build_invoice_payload(tg_id, "0123456789abcdef")
        if self.store.set_invoice(tg_id, payload):
            self.invoices.append({"chat_id": chat_id, "payload": payload,
                                  "currency": CURRENCY, "amount": PRICE_AMOUNT})
            self.sent.append(LOCALES[locale]["invoice_note"])
        else:
            self.sent.append(LOCALES[locale]["invoice_repeat"])

    def answer_precheckout(self, query_id: str, ok: bool, error_message: str | None = None) -> None:
        self.precheckout_answers.append((query_id, ok, error_message))

    def refund(self, user_id: int, charge_id: str) -> None:
        self.refunds.append((user_id, charge_id))


def private(chat_id: int) -> dict:
    return {"id": chat_id, "type": "private"}


def run_self_test() -> int:
    """Офлайн self-test: команды, согласие, precheckout, идемпотентность, возврат."""
    checks: list[tuple[str, bool, str]] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append((name, ok, detail))

    store = Store(":memory:")  # self-test без файлов на диске
    bot = CaptureBot(store)

    # 1. /start на трёх локалях + постоянное inline-меню
    for i, code in enumerate(("ru", "uz", "en")):
        bot.handle_message({"chat": private(100 + i), "from": {"id": 100 + i}, "text": "/lang"})
        bot.handle_callback({"from": {"id": 100 + i}, "message": {"chat": private(100 + i)},
                             "data": "lang:%s" % code, "id": "q%s" % code})
        bot.handle_message({"chat": private(100 + i), "from": {"id": 100 + i}, "text": "/start"})
        joined = " \n ".join(bot.sent)
        check("start %s" % code, "103" in joined and "112" in joined and "HayotPlus" in joined)
    # постоянное inline-меню видно на обычном сообщении без явной клавиатуры
    bot.handle_message({"chat": private(100), "from": {"id": 100}, "text": "/paysupport"})
    check("persistent menu on message", bot.marks[-1]["inline_keyboard"][0][0]["callback_data"] == "menu:air"
          and bot.marks[-1]["inline_keyboard"][1][0]["callback_data"] == "menu:buy"
          and all(b["text"] for row in bot.marks[-1]["inline_keyboard"] for b in row))

    # 2. /air и /weather: пометка синтетики, значение/единица/время/источник
    bot.sent.clear()
    bot.handle_message({"chat": private(100), "from": {"id": 100}, "text": "/air"})
    check("air synthetic mark", "синтетические" in bot.sent[-1] and "мкг/м³" in bot.sent[-1])
    bot.handle_message({"chat": private(100), "from": {"id": 100}, "text": "/weather"})
    check("weather synthetic mark", "синтетическая" in bot.sent[-1].lower() and "°C" in bot.sent[-1])
    bot.handle_callback({"from": {"id": 100}, "message": {"chat": private(100)}, "data": "menu:weather", "id": "mw"})
    check("menu weather works", "°C" in bot.sent[-1])

    # 3. /buy без согласия запрещён; групповой чат игнорируется
    bot.sent.clear()
    bot.handle_message({"chat": {"id": 999, "type": "group"}, "from": {"id": 100}, "text": "/air"})
    check("group chat ignored", bot.sent == [])
    bot.handle_message({"chat": private(200), "from": {"id": 200}, "text": "/buy"})
    check("buy blocked without consent", "Сначала требуется явное согласие" in bot.sent[0])
    check("no invoice without consent", len(bot.invoices) == 0)

    # 4. /terms → согласие → подтверждение → счёт 19 XTR
    bot.handle_message({"chat": private(200), "from": {"id": 200}, "text": "/terms"})
    check("terms version shown", TERMS_VERSION in bot.sent[-1])
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "consent", "id": "qc"})
    check("consent saved", "Согласие сохранено" in bot.sent[-1] and store.has_consent(200))
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "buy_confirm", "id": "qb"})
    check("invoice opened after consent", len(bot.invoices) == 1 and bot.invoices[0]["amount"] == PRICE_STARS
          and bot.invoices[0]["currency"] == "XTR")

    # 5. precheckout: валидная и невалидные комбинации + ложный payload + резерв
    ok_payload = bot.invoices[0]["payload"]
    forged = ok_payload[:-1] + ("0" if ok_payload[-1] != "0" else "1")
    bot.handle_pre_checkout({"id": "p1", "from": {"id": 200}, "invoice_payload": forged,
                             "currency": "XTR", "total_amount": PRICE_AMOUNT})
    check("precheckout forged payload rejected", bot.precheckout_answers[-1][1] is False)
    bot.handle_pre_checkout({"id": "p1b", "from": {"id": 200}, "invoice_payload": ok_payload,
                             "currency": "XTR", "total_amount": PRICE_AMOUNT})
    check("precheckout valid ok", bot.precheckout_answers[-1][1] is True)
    bot.handle_pre_checkout({"id": "p1b", "from": {"id": 200}, "invoice_payload": ok_payload,
                             "currency": CURRENCY, "total_amount": PRICE_AMOUNT})
    check("precheckout retry keeps original decision", bot.precheckout_answers[-1][1] is True)
    check("existing invoice cannot be replaced", not store.set_invoice(200, build_invoice_payload(200, "aaaaaaaaaaaaaaaa")))
    bot.handle_pre_checkout({"id": "p2", "from": {"id": 999}, "invoice_payload": ok_payload,
                             "currency": "XTR", "total_amount": PRICE_AMOUNT})
    bot.handle_pre_checkout({"id": "p3", "from": {"id": 200}, "invoice_payload": ok_payload,
                             "currency": "XTR", "total_amount": 18})
    bot.handle_pre_checkout({"id": "p4", "from": {"id": 200}, "invoice_payload": "bad:payload",
                             "currency": "XTR", "total_amount": PRICE_AMOUNT})
    bot.handle_pre_checkout({"id": "p5", "from": {"id": 200}, "invoice_payload": ok_payload,
                             "currency": "XTR", "total_amount": PRICE_AMOUNT})
    answers = {q: ok for q, ok, _ in bot.precheckout_answers}
    check("precheckout wrong user rejected", answers.get("p2") is False)
    check("precheckout wrong amount rejected", answers.get("p3") is False)
    check("precheckout bad payload rejected", answers.get("p4") is False)
    check("second checkout reserved out", answers.get("p5") is False
          and store.conn.execute("SELECT checkout_reserved FROM users WHERE tg_id=200").fetchone()[0] == 1)

    # 5b. Повторное нажатие подтверждения после precheckout не выставляет новый счёт:
    # payload не перезаписывается, резерв не сбрасывается, первый платёж не теряется
    bot.sent.clear()
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "buy_confirm", "id": "qb2"})
    check("repeated confirm does not re-invoice", "требует проверки" in bot.sent[-1]
          and len(bot.invoices) == 1
          and store.conn.execute("SELECT last_invoice_payload FROM users WHERE tg_id=200").fetchone()[0] == ok_payload)
    check("reservation survives repeated confirm",
          store.conn.execute("SELECT checkout_reserved FROM users WHERE tg_id=200").fetchone()[0] == 1)
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "buy_confirm", "id": "qb3"})
    check("no second invoice payload", len(bot.invoices) == 1)

    # 6. successful_payment: открытие идемпотентно; пустой charge_id отклоняется
    bot.sent.clear()
    pay = {"chat": private(200), "from": {"id": 200},
           "successful_payment": {"telegram_payment_charge_id": "chg1", "invoice_payload": ok_payload,
                                  "currency": "XTR", "total_amount": PRICE_AMOUNT}}
    bot.handle_successful_payment(pay)
    check("unlocked after payment", "Оплата получена" in bot.sent[-1])
    bot.handle_successful_payment(dict(pay))
    check("duplicate payment idempotent", "Повторного списания нет" in bot.sent[-1])
    bot.sent.clear()
    empty_charge = {"chat": private(200), "from": {"id": 200},
                    "successful_payment": {"telegram_payment_charge_id": "", "invoice_payload": ok_payload,
                                           "currency": "XTR", "total_amount": PRICE_AMOUNT}}
    bot.handle_successful_payment(empty_charge)
    check("empty charge id rejected", "не соответствует выставленному счёту" in bot.sent[-1])
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "menu:report", "id": "mr"})
    check("paid menu opens report", "Демо-отчёт" in bot.sent[-1] and "синтетическая" in bot.sent[-1])

    # 7. refunded_payment: доступ закрыт; replay successful_payment не восстанавливает
    bot.sent.clear()
    refund_msg = {"chat": private(200), "from": {"id": 200},
                  "refunded_payment": {"telegram_payment_charge_id": "chg1"}}
    bot.handle_refunded_payment(refund_msg)
    check("refund closes access", "возвращена" in bot.sent[-1])
    bot.handle_refunded_payment(refund_msg)
    check("duplicate refund idempotent", sum("возвращена" in s for s in bot.sent) == 1)
    bot.handle_refunded_payment({"chat": private(200),
                                 "refunded_payment": {"telegram_payment_charge_id": "chg1"}})
    check("refund without from uses chat id", sum("возвращена" in s for s in bot.sent) == 1)
    bot.handle_successful_payment(dict(pay))
    check("replay after refund does not unlock", "после возврата не восстанавливается" in bot.sent[-1]
          and store.conn.execute("SELECT unlocked FROM users WHERE tg_id=200").fetchone()[0] == 0)
    bot.handle_callback({"from": {"id": 200}, "message": {"chat": private(200)}, "data": "menu:report", "id": "mr2"})
    check("report paywalled after refund", "после разовой оплаты" in bot.sent[-1])
    new_payload = build_invoice_payload(200, "aaaaaaaaaaaaaaaa")
    check("refunded invoice can be replaced", store.set_invoice(200, new_payload))
    check("old payment remains refunded after replacement", store.finalize_payment(
        200, "chg1", ok_payload, PRICE_AMOUNT, CURRENCY) == "refund_replay")

    class FailingOnce:
        def __init__(self):
            self.calls = []
        def handle_update(self, update):
            self.calls.append(update["update_id"])
            if update["update_id"] == 11 and self.calls.count(11) == 1:
                raise RuntimeError("synthetic failure")

    fake = FailingOnce()
    offset, ok = process_updates(fake, [{"update_id": 10}, {"update_id": 11}, {"update_id": 12}], 10)
    check("poll failure leaves failed update unacknowledged", not ok and offset == 11 and fake.calls == [10, 11])
    offset, ok = process_updates(fake, [{"update_id": 11}, {"update_id": 12}], offset)
    check("poll retry processes failed update first", ok and offset == 13 and fake.calls == [10, 11, 11, 12])

    # 8. Бесплатная экстренная справка без оплаты
    bot.sent.clear()
    bot.handle_message({"chat": private(300), "from": {"id": 300}, "text": "/help"})
    check("emergency help free", "бесплатна" in bot.sent[-1] and "112" in bot.sent[-1])

    store.close()

    public_store = Store(":memory:")
    public_bot = CaptureBot(public_store, public_demo=True)
    for locale in LOCALES:
        public_store.ensure_user(400, locale)
        for command in ("/start presentation", "/help"):
            public_bot.handle_message({"chat": private(400), "from": {"id": 400}, "text": command})
            check(f"public {command} {locale}", "/air" in public_bot.sent[-1] and "112" in public_bot.sent[-1]
                  and not any(item in public_bot.sent[-1] for item in PAYMENT_COMMANDS))
            check(f"Telegram Mini App on {command} {locale}",
                  public_bot.marks[-1]["inline_keyboard"][0] == mini_app_row(locale))
    public_bot.handle_message({"chat": private(400), "from": {"id": 400}, "text": "/buy"})
    for callback in PAYMENT_CALLBACKS:
        public_bot.handle_callback({"from": {"id": 400}, "message": {"chat": private(400)}, "data": callback})
    public_bot.handle_update({"pre_checkout_query": {}})
    public_bot.handle_update({"message": {"successful_payment": {}}})
    public_bot.handle_update({"message": {"refunded_payment": {}}})
    check("public demo does not route payments", not public_bot.invoices and not public_bot.precheckout_answers
          and not public_store.has_consent(400) and len(public_bot.marks[-1]["inline_keyboard"]) == 2)
    public_store.close()
    transport = TelegramClient("synthetic", public_demo=True)
    blocked = []
    for method in ("sendInvoice", "answerPreCheckoutQuery", "refundStarPayment"):
        try:
            transport.call(method)
        except RuntimeError as error:
            if "disabled" in str(error):
                blocked.append(method)
    check("public transport blocks payment methods", len(blocked) == 3)

    failed = [c for c in checks if not c[1]]
    for name, ok, detail in checks:
        print("%s %s%s" % ("PASS" if ok else "FAIL", name, (" — " + detail) if detail and not ok else ""))
    print("Total: %d, failed: %d" % (len(checks), len(failed)))
    return 0 if not failed else 1


# --- Точка входа -------------------------------------------------------------

def load_bot_env() -> None:
    try:
        from dotenv import dotenv_values
    except ImportError:
        return

    env_file = BOT_DIR.parent / ".env"
    if not env_file.is_file():
        return
    config = dotenv_values(env_file, encoding="utf-8-sig", interpolate=False)
    for name in ("HAYOTPLUS_BOT_TOKEN", "HAYOTPLUS_MINI_APP_URL"):
        if config.get(name):
            os.environ.setdefault(name, config[name])


def main() -> int:
    parser = argparse.ArgumentParser(description="HayotPlus demo Telegram bot (stdlib + SQLite)")
    parser.add_argument("--self-test", action="store_true", help="офлайн самопроверка без сети и токена")
    parser.add_argument("--public-demo", action="store_true", help="обычный Telegram без платежей")
    args = parser.parse_args()
    if args.self_test:
        return run_self_test()

    load_bot_env()
    token = os.environ.get("HAYOTPLUS_BOT_TOKEN", "").strip()
    if not token:
        print("Переменная окружения HAYOTPLUS_BOT_TOKEN не установлена.", file=sys.stderr)
        return 2
    if not re.fullmatch(r"\d+:[A-Za-z0-9_-]+", token):
        # формат токена Bot API: <цифровой ID>:<URL-safe хвост>; сам токен не выводим
        print("HAYOTPLUS_BOT_TOKEN не похож на токен Bot API. Запуск отменён.", file=sys.stderr)
        return 2
    try:
        mini_app = urlsplit(os.environ.get("HAYOTPLUS_MINI_APP_URL", MINI_APP_URL).strip())
        if mini_app.scheme != "https" or not mini_app.hostname or mini_app.username or mini_app.password or mini_app.fragment:
            raise ValueError
    except ValueError:
        print("HAYOTPLUS_MINI_APP_URL должен быть HTTPS-адресом без реквизитов и фрагмента.", file=sys.stderr)
        return 2
    client = TelegramClient(token, public_demo=args.public_demo)
    try:
        client.call("getMe")
    except RuntimeError as exc:
        # неверный токен не должен уходить в бесконечные retries; токен не выводим
        print("Проверка токена через getMe не прошла: %s. Запуск отменён." % exc, file=sys.stderr)
        return 3
    store = Store(PUBLIC_DEMO_DB_PATH if args.public_demo else DB_PATH)
    bot = DemoBot(store, client, public_demo=args.public_demo)
    mode = "обычный Telegram, платежи отключены" if args.public_demo else "Telegram test endpoint"
    print(f"HayotPlus demo bot запущен ({mode}).", flush=True)
    try:
        poll_loop(bot, client)
    finally:
        store.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
