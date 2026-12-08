from django.apps import AppConfig


class HayotplusConfig(AppConfig):
    name = "hayotplus"

    def ready(self):
        from . import checks  # noqa: F401
