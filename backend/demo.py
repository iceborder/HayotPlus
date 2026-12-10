"""Start the loopback-only synthetic demo from any working directory."""
import os
from pathlib import Path
import secrets
import subprocess
import sys

from hayotplus.project_env import initialize_env, load_project_env


def main():
    if sys.argv[1:] == ['--init-env']:
        initialize_env()
        print('Local .env is ready.')
        return
    load_project_env()
    env = os.environ.copy()
    env.setdefault("HAYOTPLUS_DB", "sqlite-demo")
    # A new launcher process starts a fresh session unless the caller supplies a key.
    env.setdefault("HAYOTPLUS_SECRET_KEY", secrets.token_urlsafe(64))
    directory = Path(__file__).resolve().parent
    commands = [["migrate", "--noinput"], ["seed_demo_air"]]
    commands.append(["runserver", "127.0.0.1:8041", "--noreload"])
    for args in commands:
        subprocess.run([sys.executable, "manage.py", *args], cwd=directory, env=env, check=True)


if __name__ == "__main__":
    main()
