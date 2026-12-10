import os

from django.core.asgi import get_asgi_application

from .project_env import load_project_env

load_project_env()
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hayotplus.settings')
application = get_asgi_application()
