"""Local synthetic environment. Production requires separate reviewed settings."""

import json
import os
import re
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .project_env import load_project_env

load_project_env()
BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ["HAYOTPLUS_SECRET_KEY"]
if len(SECRET_KEY.encode("utf-8")) < 32:
    raise ImproperlyConfigured("HAYOTPLUS_SECRET_KEY must contain at least 32 bytes.")
DEBUG = False
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "[::1]"]
ROOT_URLCONF = "hayotplus.urls"
INSTALLED_APPS = [
    "hayotplus.apps.HayotplusConfig",
    "django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions",
    "rest_framework", "access", "health", "environment", "appointments", "notifications", "journal",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "hayotplus.http.LocalDemoMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "hayotplus.http.CabinetSessionMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
APPEND_SLASH = False
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
}]
USE_TZ = True
TIME_ZONE = "UTC"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
SESSION_COOKIE_SAMESITE = "Strict"
CSRF_COOKIE_SAMESITE = "Strict"
CSRF_FAILURE_VIEW = "hayotplus.http.csrf_error"
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "access.staff_auth.PatientJWTAuthentication",
        "access.staff_auth.StaffSessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "EXCEPTION_HANDLER": "hayotplus.http.api_exception",
}
HAYOTPLUS_SMS_BACKEND = os.environ.get("HAYOTPLUS_SMS_BACKEND", "fake")
HAYOTPLUS_BOT_TOKEN = os.environ.get("HAYOTPLUS_BOT_TOKEN", "").strip()
HAYOTPLUS_REGISTRATION_BOT_USERNAME = os.environ.get("HAYOTPLUS_REGISTRATION_BOT_USERNAME", "").strip()
HAYOTPLUS_REGISTRATION_WEBHOOK = os.environ.get("HAYOTPLUS_REGISTRATION_WEBHOOK", "0") == "1"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
]
AIR_WEB_FORECAST_ENABLED = os.environ.get("HAYOTPLUS_AIR_WEB_FORECAST", "0") == "1"
AIR_WEB_MAP_ENABLED = os.environ.get("HAYOTPLUS_AIR_WEB_MAP", "0") == "1"
try:
    HAYOTPLUS_STAFF_TOTP = json.loads(os.environ.get("HAYOTPLUS_STAFF_TOTP", "{}"))
    if not isinstance(HAYOTPLUS_STAFF_TOTP, dict):
        raise ValueError()
    totp_seeds = list(HAYOTPLUS_STAFF_TOTP.values())
    if any(not isinstance(seed, str) or not re.fullmatch(r"[A-Z2-7]{32}", seed) for seed in totp_seeds):
        raise ValueError()
    if len(totp_seeds) != len(set(totp_seeds)):
        raise ValueError()
except ValueError:
    raise ImproperlyConfigured("Invalid local staff TOTP configuration.") from None
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "AUTH_HEADER_TYPES": ("Bearer",),
}
db = os.environ.get("HAYOTPLUS_DB", "postgres")
if db == "postgres":
    DATABASES = {"default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("PGDATABASE", "hayotplus_dev"),
        "USER": os.environ.get("PGUSER", "hayotplus"),
        "PASSWORD": os.environ.get("PGPASSWORD", ""),
        "HOST": os.environ.get("PGHOST", "127.0.0.1"),
        "PORT": os.environ.get("PGPORT", "5432"),
    }}
elif db == "sqlite-demo":
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3",
                              "NAME": BASE_DIR / "demo.sqlite3",
                              "OPTIONS": {"transaction_mode": "IMMEDIATE"}}}
else:
    raise ImproperlyConfigured("Unknown HAYOTPLUS_DB")
