"""Exercise the backend against a new, local PostgreSQL cluster and dispose of it."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time


BACKEND = Path(__file__).resolve().parents[1] / "backend"
RECOVERY_TARGET = "hayotplus_recovery_probe"
UNSAFE_RESTORE_PATH = "%\"'!&|<>$\x60\n\r"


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
    # A started postgres process inherits pg_ctl's handles on Windows; piping pg_ctl
    # would therefore keep communicate() open until the server stops.
    capture = Path(args[0]).stem.lower() != "pg_ctl"
    completed = subprocess.run(
        args, cwd=BACKEND, env=env, check=False, text=capture, capture_output=capture, timeout=120,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    )
    if completed.stdout:
        print(completed.stdout, end="")
    if completed.stderr:
        print(completed.stderr, end="", file=sys.stderr)
    if check and completed.returncode:
        raise subprocess.CalledProcessError(completed.returncode, completed.args)
    return completed


def local_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def postgres_tool(postgres, name):
    executable = postgres.with_name(name + postgres.suffix)
    if not executable.is_file():
        raise RuntimeError(f"Missing {name} in {postgres.parent}.")
    return executable


def stop_cluster(pg_ctl, data, env):
    if not (data / "postmaster.pid").exists():
        return
    stopped = run(pg_ctl, "-D", data, "stop", "-m", "fast", "-w", "-t", "30", env=env, check=False)
    if stopped.returncode and (data / "postmaster.pid").exists():
        run(pg_ctl, "-D", data, "stop", "-m", "immediate", "-w", "-t", "15", env=env, check=False)
    if (data / "postmaster.pid").exists():
        raise RuntimeError(f"Shutdown could not be confirmed. Inspect the temporary cluster at {data}.")


def wait_for_archive(archive, data, segment):
    started = time.monotonic()
    target = archive / segment
    while time.monotonic() - started < 30:
        if target.is_file() and (data / "pg_wal" / "archive_status" / f"{segment}.done").exists():
            return time.monotonic() - started
        time.sleep(0.2)
    raise RuntimeError("The restore point WAL segment was not archived within 30 seconds.")


def recovery_drill(pg_ctl, postgres, directory, env):
    import psycopg

    probe = [sys.executable, str(Path(__file__).with_name("recovery_probe.py"))]
    data = directory / "data"
    archive = directory / "wal-archive"
    backup = directory / "base-backup"
    restored = directory / "restored"
    run(*probe, "baseline", data, env=env)
    started = time.monotonic()
    run(postgres_tool(postgres, "pg_basebackup"), "--pgdata", backup, "--wal-method=stream", "--checkpoint=fast",
        "--no-password", env=env)
    backup_seconds = time.monotonic() - started
    run(postgres_tool(postgres, "pg_verifybackup"), backup, env=env)
    manifest_hash = hashlib.sha256((backup / "backup_manifest").read_bytes()).hexdigest()
    run(*probe, "before_target", data, env=env)
    connect = {
        "host": env["PGHOST"], "port": env["PGPORT"], "user": env["PGUSER"],
        "password": env["PGPASSWORD"], "dbname": env["PGDATABASE"], "connect_timeout": 5,
    }
    with psycopg.connect(**connect, autocommit=True) as connection:
        lsn, segment = connection.execute(
            "SELECT lsn::text, pg_walfile_name(lsn) FROM pg_create_restore_point(%s) AS lsn",
            (RECOVERY_TARGET,),
        ).fetchone()
        run(*probe, "after_target", data, env=env)
        connection.execute("SELECT pg_switch_wal()")
    archived_seconds = wait_for_archive(archive, data, segment)
    stop_cluster(pg_ctl, data, env)

    started = time.monotonic()
    shutil.copytree(backup, restored)
    port = local_port()
    restored_env = dict(env, PGPORT=str(port))
    archive_path = str(archive) if os.name == "nt" else archive.as_posix()
    if any(char in archive_path for char in UNSAFE_RESTORE_PATH):
        raise RuntimeError("The temporary directory contains characters unsafe for the restore command.")
    if os.name == "nt":
        restore_command = f'copy /b /y "{archive_path}\\%f" "%p" > NUL'
    else:
        restore_command = f'cp "{archive_path}/%f" "%p"'
    with (restored / "postgresql.conf").open("a", encoding="utf-8") as config:
        config.write(f"\nport = {port}\narchive_mode = off\narchive_library = ''\n")
        escaped_command = restore_command.replace("\\", "\\\\")
        config.write(f"restore_command = '{escaped_command}'\n")
        config.write(f"recovery_target_name = '{RECOVERY_TARGET}'\nrecovery_target_action = 'promote'\n")
    (restored / "recovery.signal").touch()
    recovery_log = directory / "recovery.log"
    try:
        run(pg_ctl, "-D", restored, "-l", recovery_log, "-w", "-t", "45", "start", env=restored_env)
    except subprocess.CalledProcessError:
        if recovery_log.is_file():
            print(recovery_log.read_text(encoding="utf-8", errors="replace"), file=sys.stderr)
        raise
    connect["port"] = port
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        with psycopg.connect(**connect) as connection:
            if not connection.execute("SELECT pg_is_in_recovery()").fetchone()[0]:
                break
        time.sleep(0.2)
    else:
        raise RuntimeError("Recovered cluster did not promote within 30 seconds.")
    run(*probe, "verify", restored, env=restored_env)
    run(sys.executable, "manage.py", "check", "--database", "default", env=restored_env)
    print("Recovery evidence: " + json.dumps({
        "scope": "isolated synthetic PostgreSQL",
        "target": RECOVERY_TARGET,
        "target_lsn": lsn,
        "backup_manifest_sha256": manifest_hash,
        "backup_seconds": round(backup_seconds, 3),
        "archive_wait_after_switch_seconds": round(archived_seconds, 3),
        "restore_and_probes_seconds": round(time.monotonic() - started, 3),
    }), flush=True)


def verify(binary_directory, *, recovery=False, split_services=False):
    initdb, pg_ctl, postgres = find_bin(binary_directory)
    # Ignore libpq service, password and cluster settings inherited from the shell.
    env = {k: v for k, v in os.environ.items()
           if not k.upper().startswith(("PG", "DJANGO_", "HAYOTPLUS_")) and k.upper() != "PYTHONPATH"}
    port = local_port()
    password = secrets.token_urlsafe(32)
    env.update(
        HAYOTPLUS_DB="postgres", HAYOTPLUS_SECRET_KEY=secrets.token_urlsafe(48),
        PGHOST="127.0.0.1", PGPORT=str(port), PGDATABASE="postgres",
        PGUSER="hayotplus_verifier", PGPASSWORD=password, PGCLIENTENCODING="UTF8",
        DJANGO_SETTINGS_MODULE="hayotplus.settings", PYTHONIOENCODING="utf-8",
    )
    temporary_root = Path(tempfile.gettempdir()).resolve()
    if recovery and any(char in str(temporary_root) for char in UNSAFE_RESTORE_PATH):
        temporary_root = (BACKEND.parent / ".local" / "pg-recovery-work").resolve()
        if any(char in str(temporary_root) for char in UNSAFE_RESTORE_PATH):
            raise RuntimeError("Set a temporary directory with a shell-safe path for the recovery drill.")
        temporary_root.mkdir(parents=True, exist_ok=True)
        env.update(TMP=str(temporary_root), TEMP=str(temporary_root), TMPDIR=str(temporary_root))
    directory = Path(tempfile.mkdtemp(prefix="hayotplus-pg-check-", dir=temporary_root)).resolve()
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
        if recovery:
            archive = directory / "wal-archive"
            archive.mkdir()
            with (data / "postgresql.conf").open("a", encoding="utf-8") as config:
                escaped = archive.as_posix().replace("'", "''")
                config.write(f"\narchive_mode = on\narchive_library = 'basic_archive'\n")
                config.write(f"basic_archive.archive_directory = '{escaped}'\n")
        run(pg_ctl, "-D", data, "-l", server_log, "-w", "-t", "45", "start", env=env)
        manage = [sys.executable, "manage.py"]
        run(*manage, "migrate", "--noinput", env=env)
        run(*manage, "makemigrations", "--check", "--dry-run", env=env)
        run(*manage, "check", "--database", "default", env=env)
        if recovery:
            recovery_drill(pg_ctl, postgres, directory, env)
        elif split_services:
            from check_split_services import check

            web_port, api_port = local_port(), local_port()
            while web_port == api_port:
                api_port = local_port()
            check(env, web_port, api_port)
        else:
            run(*manage, "test", ".", "health.postgres_replay_check", "--noinput", env=env)
    finally:
        try:
            stop_cluster(pg_ctl, directory / "restored", env)
        finally:
            stop_cluster(pg_ctl, data, env)
        if directory.parent != temporary_root or not directory.name.startswith("hayotplus-pg-check-"):
            raise RuntimeError(f"Refusing to remove an unexpected directory: {directory}")
        shutil.rmtree(directory)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pg-bin", type=Path, help="PostgreSQL server bin directory")
    parser.add_argument("--recovery", action="store_true", help="Run the isolated backup and point-in-time recovery drill")
    parser.add_argument("--split-services", action="store_true", help="Check the built web and ASGI as separate processes")
    options = parser.parse_args()
    if options.recovery and options.split_services:
        parser.error("Run the recovery drill and split services check separately.")
    verify(options.pg_bin, recovery=options.recovery, split_services=options.split_services)
