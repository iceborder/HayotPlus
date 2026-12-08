"""Check the built web process and Django ASGI against an isolated database."""

from contextlib import ExitStack, contextmanager
from http.cookiejar import CookieJar
from pathlib import Path
import json
import os
import subprocess
import sys
from tempfile import TemporaryFile
import time
from urllib.error import HTTPError, URLError
from urllib.request import HTTPCookieProcessor, Request, build_opener


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
WEB = ROOT / "clients" / "web"


@contextmanager
def server(args, cwd, env):
    with TemporaryFile() as log, subprocess.Popen(
        args, cwd=cwd, env=env, stdout=log, stderr=subprocess.STDOUT,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    ) as process:
        try:
            yield process
        except Exception:
            log.seek(0)
            print(log.read().decode("utf-8", errors="replace"), file=sys.stderr)
            raise
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()


def wait_for(process, client, url):
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"Service exited with {process.returncode}: {url}")
        try:
            with client.open(url, timeout=2) as response:
                if response.status == 200:
                    return
        except URLError:
            pass
        time.sleep(0.2)
    raise TimeoutError(f"Service did not respond: {url}")


def check(env, web_port, api_port):
    if not (WEB / "dist" / "index.html").is_file():
        raise RuntimeError("Run npm --prefix clients/web run build before the split service check.")
    web_url = f"http://127.0.0.1:{web_port}"
    api_url = f"http://127.0.0.1:{api_port}"
    jar = CookieJar()
    browser = build_opener(HTTPCookieProcessor(jar))
    with ExitStack() as stack:
        api = stack.enter_context(server(
            [sys.executable, "-m", "uvicorn", "hayotplus.asgi:application", "--host", "127.0.0.1",
             "--port", str(api_port), "--no-proxy-headers", "--no-access-log"], BACKEND, env,
        ))
        wait_for(api, build_opener(), api_url + "/")
        web = stack.enter_context(server(
            ["node", "serve.mjs"], WEB,
            dict(env, HAYOTPLUS_API_ORIGIN=api_url, HAYOTPLUS_WEB_PORT=str(web_port)),
        ))
        wait_for(web, browser, web_url + "/sos")
        with browser.open(web_url + "/session-bootstrap", timeout=5) as response:
            if json.load(response).get("synthetic") is not True or "no-store" not in response.headers["Cache-Control"]:
                raise RuntimeError("The isolated session and response caching policy were not observed.")
        csrf = next(cookie.value for cookie in jar if cookie.name == "csrftoken")
        request = Request(
            web_url + "/api/v1/demo/session/", data=b"{}", method="POST",
            headers={"Content-Type": "application/json", "Origin": web_url, "X-CSRFToken": csrf},
        )
        with browser.open(request, timeout=5) as response:
            user = json.load(response)
            if not user.get("synthetic") or not user.get("user_id"):
                raise RuntimeError("Could not persist a synthetic user over the frontend proxy.")
        with browser.open(web_url + "/session-bootstrap", timeout=5) as response:
            if not json.load(response).get("offline_account"):
                raise RuntimeError("The newly stored session did not survive the proxied request.")
        anonymous = Request(web_url + "/api/v1/demo/session/", data=b"{}", method="POST",
                            headers={"Content-Type": "application/json", "Origin": web_url})
        try:
            with build_opener().open(anonymous, timeout=5):
                raise RuntimeError("The anonymous write should require matching CSRF credentials.")
        except HTTPError as error:
            if error.code != 403:
                raise
        print("Split services evidence: web, ASGI, PostgreSQL write, session round trip, CSRF denial", flush=True)
