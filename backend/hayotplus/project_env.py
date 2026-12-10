import os
from pathlib import Path
from secrets import token_urlsafe

from dotenv import dotenv_values, set_key


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / '.env'
REGISTRATION_TOKEN = 'HAYOTPLUS_REGISTRATION_BOT_TOKEN'


def project_env():
    return dotenv_values(ENV_FILE, encoding='utf-8-sig', interpolate=False) if ENV_FILE.is_file() else {}


def load_project_env():
    for key, value in project_env().items():
        if key != REGISTRATION_TOKEN and value:
            os.environ.setdefault(key, value)


def registration_bot_token():
    return (os.environ.get(REGISTRATION_TOKEN, project_env().get(REGISTRATION_TOKEN)) or '').strip()


def initialize_env():
    try:
        with ENV_FILE.open('xb') as output:
            output.write((PROJECT_ROOT / '.env.example').read_bytes())
    except FileExistsError:
        pass
    if not project_env().get('HAYOTPLUS_SECRET_KEY'):
        set_key(str(ENV_FILE), 'HAYOTPLUS_SECRET_KEY', token_urlsafe(48), quote_mode='never', encoding='utf-8-sig')
