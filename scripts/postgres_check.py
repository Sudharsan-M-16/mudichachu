"""Run the account suite on a disposable loopback TLS cluster with no Neon access."""

import argparse
import json
import os
import secrets
import subprocess
import sys
import tempfile
import time
from pathlib import Path

IMAGE = (
    "postgres@sha256:b05ed042e6779f57c6a9b67eb475035c254a7ac8b6dfb1280491aa5bd83da3b8"
)
ROOT = Path(__file__).resolve().parents[1]
KEYS = "/var/run/desk-test"


def command(*argv, data=None, timeout=20):
    result = subprocess.run(
        argv, input=data, capture_output=True, timeout=timeout, check=False
    )
    if result.returncode:
        raise RuntimeError(f"Local {argv[0]} command failed ({result.returncode}).")
    return result.stdout.decode().strip()


def cluster(folder, name):
    ca, key = folder / "tls.crt", folder / "tls.key"
    command(
        "openssl",
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "1",
        "-subj",
        "/CN=localhost",
        "-addext",
        "subjectAltName=IP:127.0.0.1,DNS:ep-sample.us-west-2.aws.neon.tech",
        "-keyout",
        key,
        "-out",
        ca,
    )
    # A wall-clock limit remains in the container even if the client is killed.
    entry = f"""
    for n in $(seq 1 60); do
        if test -e {KEYS}/ready; then
            exec timeout 450 docker-entrypoint.sh postgres -c ssl=on \
                -c ssl_cert_file={KEYS}/tls.crt -c ssl_key_file={KEYS}/tls.key \
                -c log_min_error_statement=panic -c log_parameter_max_length_on_error=0
        fi
        sleep 0.4
    done
    exit 1
    """
    command(
        "docker",
        "run",
        "--pull=never",
        "--name",
        name,
        "--rm",
        "--detach",
        "--publish",
        "127.0.0.1::5432",
        "--tmpfs",
        "/var/lib/postgresql/data:rw,size=192m",
        "--tmpfs",
        KEYS + ":rw,size=1m",
        "--memory=320m",
        "--cpus=1",
        "--env",
        f"POSTGRES_PASSWORD_FILE={KEYS}/pw",
        "--env",
        "POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256",
        "--entrypoint",
        "/bin/bash",
        IMAGE,
        "-ec",
        entry,
    )
    password = secrets.token_urlsafe(36)
    for filename, data in (
        ("pw", password.encode()),
        ("tls.crt", ca.read_bytes()),
        ("tls.key", key.read_bytes()),
    ):
        command(
            "docker",
            "exec",
            "-i",
            name,
            "bash",
            "-ec",
            f"umask 077; cat >{KEYS}/{filename}",
            data=data,
        )
    command(
        "docker",
        "exec",
        name,
        "bash",
        "-ec",
        f"cd {KEYS}; chown postgres:postgres pw tls.*; chmod 600 pw tls.*; touch ready",
    )
    address = command("docker", "port", name, "5432/tcp")
    if not address.startswith("127.0.0.1:"):
        raise RuntimeError("Expected a loopback-only binding.")
    for _ in range(45):
        if "accepting connections" in command(
            "docker",
            "exec",
            name,
            "bash",
            "-c",
            "pg_isready -h 127.0.0.1 -p 5432 -U postgres || true",
        ):
            break
        time.sleep(0.3)
    else:
        raise RuntimeError("Local cluster did not start.")
    profile = folder / "admin.json"
    with profile.open("x") as f:
        os.fchmod(f.fileno(), 0o600)
        json.dump(
            {
                "host": "127.0.0.1",
                "port": int(address.split(":")[1]),
                "user": "postgres",
                "dbname": "postgres",
                "password": password,
                "sslrootcert": str(ca),
            },
            f,
        )
    return profile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--chromium", type=Path, help="Include the three HTTPS browser checks."
    )
    args = parser.parse_args()
    command("docker", "image", "inspect", IMAGE, "--format", "{{.Id}}")
    env = {
        k: v
        for k, v in os.environ.items()
        if not k.startswith(
            (
                "PG",
                "NEON_",
                "DATABASE_URL",
                "SARVAM_",
                "MUDICHACHU_",
                "GRANT_",
                "DESK_",
                "UV_ENV_FILE",
            )
        )
    }
    name = "mud-check-" + secrets.token_hex(8)
    with tempfile.TemporaryDirectory() as folder:
        try:
            profile = cluster(Path(folder), name)
            env.update(MUDICHACHU_TEST_PG=str(profile), MUDICHACHU_MODE="offline")
            subprocess.run(
                [sys.executable, "-m", "pytest", "-q", "tests/optional_postgres.py"],
                env=env,
                cwd=ROOT,
                timeout=90,
                check=True,
            )
            if args.chromium:
                for scenario in ("accounts", "link", "announcement"):
                    subprocess.run(
                        [
                            sys.executable,
                            "-m",
                            "scripts.browser_accounts",
                            "--pg-test",
                            str(profile),
                            "--https",
                            "--chromium",
                            str(args.chromium.resolve(strict=True)),
                            "--scenario",
                            scenario,
                        ],
                        env=env,
                        cwd=ROOT,
                        timeout=105,
                        check=True,
                    )
        finally:
            subprocess.run(
                ["docker", "stop", "--time", "5", name],
                capture_output=True,
                timeout=15,
                check=False,
            )
            if command(
                "docker", "ps", "--all", "--filter", "name=^/" + name + "$", "--quiet"
            ):
                raise RuntimeError(
                    "Test container still present. Check Docker cleanup."
                )


if __name__ == "__main__":
    main()
