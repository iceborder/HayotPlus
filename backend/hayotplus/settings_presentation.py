"""Public presentation profile with a dedicated PostgreSQL database."""

import os

from django.core.exceptions import ImproperlyConfigured
from psycopg.conninfo import conninfo_to_dict

from .settings import *  # noqa: F403


ROOT_URLCONF = "hayotplus.presentation_urls"
PRESENTATION_HOST = os.environ.get('HAYOTPLUS_PUBLIC_HOST') or os.environ.get('RENDER_EXTERNAL_HOSTNAME')
ALLOWED_HOSTS = [PRESENTATION_HOST] if PRESENTATION_HOST else []
MIDDLEWARE = ["django.middleware.security.SecurityMiddleware",
              "django.middleware.csrf.CsrfViewMiddleware",
              "django.middleware.clickjacking.XFrameOptionsMiddleware"]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_REDIRECT_EXEMPT = [r"^healthz$"]
SECURE_HSTS_SECONDS = 3600
SECURE_REFERRER_POLICY = "no-referrer"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
HAYOTPLUS_SMS_BACKEND = "disabled"

db = conninfo_to_dict(os.environ["HAYOTPLUS_PRESENTATION_DATABASE_URL"])
if not all(db.get(key) for key in ("dbname", "host", "user", "password")):
    raise ImproperlyConfigured("A dedicated PostgreSQL connection is required for the presentation.")
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql", "NAME": db["dbname"], "HOST": db["host"],
    "PORT": db.get("port", "5432"), "USER": db["user"], "PASSWORD": db["password"],
    "OPTIONS": {"connect_timeout": 5, "sslmode": "require"},
}}
