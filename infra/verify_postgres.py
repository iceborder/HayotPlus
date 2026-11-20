"""Exercise the backend against a new, local PostgreSQL cluster and dispose of it."""

import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile


BACKEND = Path(__file__).resolve().parents[1] / "backend"


def find_bin(explicit):
    if explicit:
        directory = explicit
    elif executable := shutil.which("initdb"):
        directory = Path(executable).parent
    elif os.name == "nt":
        directory = Path(os.environ["ProgramFiles"]) / "PostgreSQL" / "18" / "bin"
    else:
        raise SystemExit("Supply --pg-bin with the directory containing initdb and pg_ctl.")
    suffix = ".exe" if os.name == "nt" else ""
    paths = tuple((directory / (name + suffix)).resolve() for name in ("initdb", "pg_ctl", "postgres"))
    if not all(path.is_file() for path in paths):
        raise SystemExit(f"Missing PostgreSQL server tools in {directory}. Supply --pg-bin.")
    return paths


def run(*args, env, check=True):
    return subprocess.run(
        args, cwd=BACKEND, env=env, check=check,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    )


def verify(binary_directory):
    initdb, pg_ctl, postgres = find_bin(binary_directory)
    # Ignore libpq service, password and cluster settings inherited from the shell.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("PG")}
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    password = secrets.token_urlsafe(32)
    env.update(
        HAYOTPLUS_DB="postgres", HAYOTPLUS_SECRET_KEY=secrets.token_urlsafe(48),
        PGHOST="127.0.0.1", PGPORT=str(port), PGDATABASE="postgres",
        PGUSER="hayotplus_verifier", PGPASSWORD=password, PGCLIENTENCODING="UTF8",
    )
    directory = Path(tempfile.mkdtemp(prefix="hayotplus-pg-check-")).resolve()
    data = directory / "data"
    server_log = directory / "postgres.log"
    try:
        run(postgres, "--version", env=env)
        with tempfile.NamedTemporaryFile(mode="w", encoding="ascii", dir=directory, delete=False) as f:
            f.write(password + "\n")
            pwfile = Path(f.name)
        try:
            run(initdb, "-D", data, "-U", env["PGUSER"], "--pwfile", pwfile,
                "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C", env=env)
        finally:
            pwfile.unlink(missing_ok=True)
        with (data / "postgresql.conf").open("a", encoding="ascii") as config:
            config.write(f"\nlisten_addresses = '127.0.0.1'\nport = {port}\n")
            config.write("unix_socket_directories = ''\n")
        run(pg_ctl, "-D", data, "-l", server_log, "-w", "-t", "45", "start", env=env)
        manage = [sys.executable, "manage.py"]
        run(*manage, "migrate", "--noinput", env=env)
        run(*manage, "makemigrations", "--check", "--dry-run", env=env)
        run(*manage, "check", "--database", "default", env=env)
        run(*manage, "test", "--noinput", env=env)
    finally:
        if (data / "postmaster.pid").exists():
            stopped = run(pg_ctl, "-D", data, "stop", "-m", "fast", "-w", "-t", "30", env=env, check=False)
            if stopped.returncode and (data / "postmaster.pid").exists():
                run(pg_ctl, "-D", data, "stop", "-m", "immediate", "-w", "-t", "15", env=env, check=False)
        if (data / "postmaster.pid").exists():
            raise RuntimeError(f"Shutdown could not be confirmed. Inspect the temporary cluster at {directory}.")
        shutil.rmtree(directory)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pg-bin", type=Path, help="PostgreSQL server bin directory")
    verify(parser.parse_args().pg_bin)
