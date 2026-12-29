"""Run the pinned desk image against a disposable Docker database. No cloud access."""

import argparse
import ipaddress
import json
import os
import secrets
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from app import postgres
from scripts import hosted_access, postgres_check, postgres_store, render_check
from scripts.container_check import docker

PROJECT = "example-test-12345"
SAMPLE_HOST = "ep-sample.us-west-2.aws.neon.tech"
REVISION = "f" * 40


def logs_clean(cid, private):
    logs = subprocess.run(
        ["docker", "logs", cid], capture_output=True, check=True, timeout=10
    )
    assert not any(item.encode() in logs.stdout + logs.stderr for item in private)


def exercise(image, folder, name, admin, chromium):
    # Only on the local disposable cluster. Make the project marker visible
    # over a new connection, as it would be on a direct database endpoint.
    with admin.transaction(write=True) as cx:
        cx.execute(
            "ALTER DATABASE postgres SET neon.project_id TO 'example-test-12345'"
        )
    admin.close()
    seats = folder / "seats"
    hosted_access.prepare(admin, seats, render_check.HOST, REVISION, PROJECT)
    try:
        grant = json.loads(postgres.private_read(seats / "desk-access.json"))
        keys = {
            r: postgres.private_read(seats / (r + ".key")).strip()
            for r in ("student", "staff")
        }
        address = ipaddress.ip_address(
            docker(
                "inspect", "-f", "{{.NetworkSettings.Networks.bridge.IPAddress}}", name
            )
        )
        assert address.is_private and not address.is_loopback
        profile = grant["profile"]
        del profile["sslrootcert"]
        profile.update(host=SAMPLE_HOST, port=5432)
        mount = folder / "mounted.json"
        mount.write_text(json.dumps(grant))
        ca = folder / "tls.crt"
        # World-readable synthetic mounts inside the private temporary directory
        # let the unprivileged process use the same paths as the hosted image.
        for path in (mount, ca):
            path.chmod(0o444)
        args = (
            "--dns=127.0.0.1",
            f"--add-host={SAMPLE_HOST}:{address}",
            "--env=RENDER_GIT_COMMIT=" + REVISION,
            "-v",
            f"{ca}:{postgres.DISTRO_CA}:ro",
            "-v",
            f"{mount}:/etc/secrets/desk-access.json:ro",
        )
        for first in (True, False):
            with render_check.container(image, *args) as (cid, edge, c):
                health = c.get("/health")
                assert health.headers["x-desk-revision"] == REVISION
                assert health.headers["x-desk-storage"] == "postgres"
                assert health.json() == {
                    "ok": True,
                    "mode": "offline",
                    "window": "open",
                }
                assert c.get("/ready").status_code == 200
                assert c.get("/reply.html").status_code == 403
                assert (
                    c.get(
                        "/api/state", headers={"Origin": "https://example.org"}
                    ).status_code
                    == 403
                )
                if first:
                    render_check.browser(
                        folder, edge, keys, chromium, True, persistent=True
                    )
                with admin.transaction() as cx:
                    rows = cx.execute("SELECT items FROM desks").fetchall()
                    assert len(rows) == 1 and len(json.loads(rows[0][0])) == 2
                logs_clean(cid, [profile["password"], *keys.values()])
        print(
            "PASS both tasks retained across a fresh container. No login or keys in logs."
        )
    finally:
        hosted_access.close(admin, seats, PROJECT)
    with admin.transaction() as cx:
        for table in ("desks", "accounts"):
            assert cx.execute("SELECT count(*) FROM " + table).fetchone() == (0,)
    print("PASS temporary role, both accounts and their tasks removed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image", required=True)
    parser.add_argument("--chromium", type=Path, required=True)
    args = parser.parse_args()
    os.umask(0o077)
    image = docker("image", "inspect", args.image, "--format", "{{.Id}}")
    with render_check.container(image, "--env=RENDER_GIT_COMMIT=" + REVISION) as (
        _,
        _,
        c,
    ):
        r = c.get("/health")
        assert r.headers["x-desk-revision"] == REVISION
        assert r.headers["x-desk-storage"] == "none"
        assert r.json() == {"ok": True, "mode": "offline", "window": "closed"}
        assert c.get("/ready").status_code == 503
        assert c.get("/api/state").status_code == 403
        print("PASS pinned closed boot without a secret")
    name = "mud-hosted-check-" + secrets.token_hex(8)
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        try:
            path = postgres_check.cluster(folder, name)
            admin = postgres_store.initialize(path, folder / "test-only.json")
            try:
                exercise(image, folder, name, admin, args.chromium)
            finally:
                admin.close()
        finally:
            if docker("ps", "-aq", "--filter", "name=^/" + name + "$"):
                docker("stop", "--time", "5", name)


if __name__ == "__main__":
    main()
