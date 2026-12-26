"""Local offline container drill. Creates two disposable volumes, never an external service."""

import json
import secrets
import subprocess
import time
from contextlib import ExitStack, contextmanager

import httpx

IMAGE = "mudichachu:office-check"
PYTHON = ".venv/bin/python"
HOST = "127.0.0.1:8000"


def docker(*args, timeout=25):
    result = subprocess.run(
        ["docker", *args], capture_output=True, check=False, text=True, timeout=timeout
    )
    if result.returncode:
        # Never echo an argument, key, command output, or container contents.
        raise RuntimeError(f"Local Docker {args[0]} failed ({result.returncode})")
    return result.stdout.strip()


@contextmanager
def volume():
    name = "mudichachu-check-" + secrets.token_hex(10)
    if docker("volume", "create", name) != name:
        raise RuntimeError("Could not create temporary storage")
    try:
        yield name
    finally:
        docker("volume", "rm", name)


def options(name):
    return (
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--memory=512m",
        "--pids-limit=96",
        "--tmpfs=/tmp:rw,noexec,nosuid,size=16m",
        "-v",
        name + ":/data",
        "-e",
        "MUDICHACHU_WORKSPACE=accounts",
        "-e",
        "MUDICHACHU_MODE=offline",
    )


@contextmanager
def installation(name):
    server = docker("run", "--rm", "-d", *options(name), "-p", "127.0.0.1::8000", IMAGE)
    try:
        endpoint = docker("port", server, "8000/tcp")
        assert endpoint.startswith("127.0.0.1:")
        with httpx.Client(
            base_url="http://" + endpoint,
            headers={"Host": HOST, "Origin": "http://" + HOST},
            trust_env=False,
            timeout=3,
        ) as c:
            for _ in range(60):
                try:
                    if c.get("/ready").json() == {"ok": True, "mode": "offline"}:
                        break
                except httpx.TransportError:
                    pass
                time.sleep(0.1)
            else:
                raise RuntimeError("No ready offline account installation")
            yield c
    finally:
        docker("stop", "-t", "3", server)


def login(c, key):
    c.cookies.clear()
    s = c.get("/api/state").raise_for_status().json()
    assert not s["account"]
    c.headers["X-Nonce"] = s["nonce"]
    c.post("/api/account/login", json={"key": key}).raise_for_status()
    c.headers["X-Nonce"] = c.get("/api/state").raise_for_status().json()["nonce"]


def tasks(c, op="list", **kwargs):
    return (
        c.post("/api/tasks", json={"op": op, "version": 0, **kwargs})
        .raise_for_status()
        .json()["items"]
    )


def run():
    with ExitStack() as stack:
        desks, recovery = [stack.enter_context(volume()) for _ in range(2)]
        # Generated in the isolated installation, captured only in process memory.
        keys = json.loads(
            docker(
                "run",
                "--rm",
                "--network=none",
                *options(desks),
                "--entrypoint",
                PYTHON,
                IMAGE,
                "-c",
                "from app.accounts import issue,DEFAULT_DB;import json,os;"
                'assert os.getuid()==65532 and str(DEFAULT_DB)=="/data/tasks.sqlite3";'
                'print(json.dumps([issue(DEFAULT_DB,k,"student","test") for k in ("one","two")]))',
            )
        )
        title = "Request the sample course outline"
        with installation(desks) as c:
            login(c, keys[0])
            assert tasks(c, "add", text=title)[0]["text"] == title
            previous = c.cookies.get("mudichachu")
            login(c, keys[1])
            assert tasks(c) == []
        docker(
            "run",
            "--rm",
            "--network=none",
            *options(recovery),
            "-v",
            desks + ":/original:ro",
            "--entrypoint",
            PYTHON,
            IMAGE,
            "scripts/backup_tasks.py",
            "/original/tasks.sqlite3",
            "/data/tasks.sqlite3",
        )
        rotated = json.loads(
            docker(
                "run",
                "--rm",
                "--network=none",
                *options(recovery),
                "--entrypoint",
                PYTHON,
                IMAGE,
                "-c",
                "from app.accounts import rotate,ready,DEFAULT_DB;import json;"
                "assert not ready(DEFAULT_DB);"
                'print(json.dumps([rotate(DEFAULT_DB,k) for k in ("one","two")]))',
            )
        )
        for which, access in [(desks, keys), (recovery, rotated)]:
            with installation(which) as c:
                c.cookies.set("mudichachu", previous)
                assert not c.get("/api/state").raise_for_status().json()["account"]
                if which == recovery:
                    c.headers["X-Nonce"] = (
                        c.get("/api/state").raise_for_status().json()["nonce"]
                    )
                    for old in keys:
                        assert (
                            c.post("/api/account/login", json={"key": old}).status_code
                            == 401
                        )
                login(c, access[0])
                assert [row["text"] for row in tasks(c)] == [title]
                login(c, access[1])
                assert tasks(c) == []
    print(
        "PASS private volume, non-root service, role login, restart, stale session and restored backup with replacement keys"
    )


if __name__ == "__main__":
    run()
