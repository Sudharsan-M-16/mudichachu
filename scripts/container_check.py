"""Local offline container drill. Creates two disposable volumes, never an external service."""

import json
import secrets
import subprocess
import time
from contextlib import ExitStack, contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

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


def check_context():
    """Probe the real Docker ignore rules with an entirely synthetic tree."""
    root = Path(__file__).resolve().parents[1]
    wanted = {
        "app/check.py",
        "scripts/backup_tasks.py",
        "web/reply-space.mjs",
        "web/scenes.webp",
        "web/app.js",
        "web/index.html",
        "web/core/desk.mjs",
        "web/core/tokens.css",
        "web/fonts/sample.woff2",
        "web/fonts/sample.txt",
        "pyproject.toml",
        "uv.lock",
    }
    private = {
        "desk-access.json",
        "neon-runtime.json",
        "neon-admin.json",
        ".env",
        "app/local-only.dummy",
        "web/.env",
        "web/core/drafts.wav",
        "web/private.webp",
        "web/fonts/records.db",
        "web/extra/notes.js",
        "scripts/private.py",
    }
    with TemporaryDirectory() as tmp, ExitStack() as stack:
        probe = Path(tmp)
        (probe / ".dockerignore").write_bytes((root / ".dockerignore").read_bytes())
        for name in wanted | private:
            path = probe / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"test")
        (probe / "Dockerfile").write_text("FROM scratch\nCOPY . /check/\n")
        tag = "mudichachu:boundary-" + secrets.token_hex(8)
        docker("build", "--network=none", "-q", "-t", tag, tmp)
        stack.callback(docker, "image", "rm", tag)
        # Inspect the synthetic filesystem without executing the probe image.
        cid = docker("create", "--network=none", tag, "/unused")
        stack.callback(docker, "rm", cid)
        out = probe / "copied"
        docker("cp", cid + ":/check", str(out))
        paths = {f.relative_to(out).as_posix() for f in out.rglob("*") if f.is_file()}
        assert not paths & private, "Docker included a private test file"
        assert wanted <= paths, "Docker excluded a required test file"
    print("PASS synthetic Docker context exclusions and required modules")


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
    check_context()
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
            for name in (
                "index.html",
                "scenes.webp",
                "reply.html",
                "reply-panel.js",
                "reply-space.mjs",
            ):
                local = Path(__file__).resolve().parents[1] / "web" / name
                assert (
                    c.get("/" + name).raise_for_status().content == local.read_bytes()
                )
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
