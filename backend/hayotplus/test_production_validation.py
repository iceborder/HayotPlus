import os
import tempfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, override_settings

from hayotplus.production_validation import validate_production_environment


class ProductionValidationTests(SimpleTestCase):
    def setUp(self):
        self.root = tempfile.NamedTemporaryFile()
        self.addCleanup(self.root.close)
        self.env = {
            "HAYOTPLUS_SECRET_KEY": "x" * 48, "HAYOTPLUS_ALLOWED_HOSTS": "example.org",
            "HAYOTPLUS_CSRF_TRUSTED_ORIGINS": "https://example.org",
            "HAYOTPLUS_SMS_BACKEND": "future-approved-provider", "PGDATABASE": "example",
            "PGUSER": "example", "PGPASSWORD": "synthetic", "PGHOST": "db.example.org",
            "PGPORT": "5432", "PGSSLMODE": "verify-full", "PGSSLROOTCERT": self.root.name,
        }

    def test_explicit_synthetic_environment_passes_validation_only(self):
        validate_production_environment(self.env)
        with patch.dict(os.environ, self.env, clear=True):
            with self.assertRaisesRegex(ImproperlyConfigured, "Patient deployment is disabled"):
                __import__("hayotplus.settings_production")

    def test_insecure_or_incomplete_environment_fails(self):
        for key, value in (("PGSSLMODE", "require"), ("PGSSLROOTCERT", "missing"),
                           ("HAYOTPLUS_SMS_BACKEND", "fake"), ("HAYOTPLUS_ALLOWED_HOSTS", "*"),
                           ("HAYOTPLUS_CSRF_TRUSTED_ORIGINS", "http://example.org"),
                           ("HAYOTPLUS_SECRET_KEY", ""), ("PGPASSWORD", "")):
            with self.subTest(key=key):
                with self.assertRaises(ImproperlyConfigured):
                    validate_production_environment({**self.env, key: value})

    def test_local_session_auth_hash_changes_with_secret(self):
        user = get_user_model()(username="synthetic", password="synthetic-hash")
        with override_settings(SECRET_KEY="a" * 48, SECRET_KEY_FALLBACKS=[]):
            first = user.get_session_auth_hash()
            self.assertEqual(first, user.get_session_auth_hash())
        with override_settings(SECRET_KEY="b" * 48, SECRET_KEY_FALLBACKS=[]):
            self.assertNotEqual(first, user.get_session_auth_hash())
