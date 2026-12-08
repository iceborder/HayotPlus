"""Reproduce local release checks without contacting or modifying production systems."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres", action="store_true", help="Also run the isolated PostgreSQL suite")
    parser.add_argument("--recovery", action="store_true", help="Also run the isolated PostgreSQL recovery drill")
    parser.add_argument("--deployment", action="store_true", help="Fail when deployment checks report blockers")
    options = parser.parse_args()
    report_dir = ROOT / ".local" / "release-checks" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    report_dir.mkdir(parents=True)
    # Do not inherit alternate databases, QA settings or provider credentials.
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("HAYOTPLUS_", "PG", "DJANGO_")) and k != "PYTHONPATH"}
    env.update(HAYOTPLUS_DB="sqlite-demo", HAYOTPLUS_SECRET_KEY=secrets.token_urlsafe(64),
               PYTHONIOENCODING="utf-8", DJANGO_SETTINGS_MODULE="hayotplus.settings")
    report = {"at": datetime.now(timezone.utc).isoformat(), "checks": [],
              "postgres_requested": options.postgres,
              "recovery_requested": options.recovery,
              "public_release": "blocked; see docs/RELEASE_READINESS.md"}

    def run(name, args, cwd=BACKEND, *, require_tests=False, require_recovery=False, deployment=False, timeout=240):
        started = time.monotonic()
        try:
            process = subprocess.run(args, cwd=cwd, env=env, capture_output=True, text=True,
                                     encoding="utf-8", errors="replace", timeout=timeout,
                                     creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            output = process.stdout + process.stderr
            passed = process.returncode == 0
            if require_tests and not re.search(r"Ran [1-9]\d* tests?\b", output):
                passed = False
                output += "\nNo non-empty Django test suite was observed.\n"
            recovery_evidence = None
            if require_recovery:
                match = re.search(r"^Recovery evidence: (\{.*\})$", output, re.MULTILINE)
                try:
                    recovery_evidence = json.loads(match[1]) if match else None
                except json.JSONDecodeError:
                    pass
                if not isinstance(recovery_evidence, dict) or not recovery_evidence.get("target_lsn"):
                    passed = False
                    output += "\nNo successful recovery evidence was observed.\n"
            result = {"name": name, "passed": passed, "exit_code": process.returncode,
                      "deployment": deployment, "seconds": round(time.monotonic() - started, 2)}
            if recovery_evidence:
                result["evidence"] = recovery_evidence
        except (OSError, subprocess.TimeoutExpired) as error:
            output = str(error)
            result = {"name": name, "passed": False, "deployment": deployment, "error": str(error)}
        (report_dir / f"{name}.log").write_text(output, encoding="utf-8")
        report["checks"].append(result)
        print(f"{name}: {'PASS' if result['passed'] else 'BLOCKED' if deployment else 'FAIL'}", flush=True)

    python = sys.executable
    run("django-check", [python, "manage.py", "check"])
    run("migration-drift", [python, "manage.py", "makemigrations", "--check", "--dry-run"])
    run("sqlite", [python, "manage.py", "test", "--noinput"], require_tests=True)
    run("openapi", [python, "-m", "openapi_spec_validator", "openapi.yaml"])
    if options.postgres:
        run("postgres", [python, str(ROOT / "infra/verify_postgres.py")], require_tests=True)
    if options.recovery:
        run("postgres-recovery", [python, str(ROOT / "infra/verify_postgres.py"), "--recovery"], require_recovery=True)
    run("deployment", [python, "manage.py", "check", "--deploy"], deployment=True)
    report["local_passed"] = all(check["passed"] for check in report["checks"] if not check["deployment"])
    target = report_dir / "result.json"
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Report: {target}", flush=True)
    print("Local checks do not approve a patient deployment.", flush=True)
    failed = not report["local_passed"] or (options.deployment and not report["checks"][-1]["passed"])
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
