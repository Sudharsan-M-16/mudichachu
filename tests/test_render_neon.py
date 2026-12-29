"""The Render window must be explicitly bound to an approved build and host."""

import json
import os
import time

import pytest
from test_render_desk import ENV, HOST, client

from scripts import check_release, render_desk

REV = "2" * 40
DEPLOY = dict(ENV, RENDER_GIT_COMMIT=REV)
FAKE = "synthetic-sample-only"


def fixture():
    return {
        "host": HOST,
        "revision": REV,
        "project": "example-test-12345",
        "expires": int(time.time()) + 60,
        "profile": {
            "user": "mudhost_" + "1" * 16,
            "password": FAKE,
            "host": "ep-sample.us-west-2.aws.neon.tech",
            "dbname": "example",
            "port": 5432,
        },
    }


def test_lock_reports_commit_without_database_or_render_access(tmp_path):
    app = render_desk.application(DEPLOY, tmp_path)
    with client(app) as c:
        res = c.get("/health")
        assert res.headers.get("x-desk-revision") == REV
        assert res.json() == {"ok": True, "mode": "offline", "window": "closed"}
        assert c.get("/ready").status_code == 503
        assert c.get("/api/state").status_code == 403
    assert not list(tmp_path.iterdir())


def test_neon_material_is_private_and_restricted_to_one_deploy(tmp_path, monkeypatch):
    from scripts import render_neon

    assert check_release.restricted("elsewhere/desk-access.json")
    assert check_release.restricted("elsewhere/retire.json")
    mount = tmp_path / "desk-access.json"
    monkeypatch.setattr(render_neon, "SECRET", mount)
    expected = fixture()
    assert render_neon.read(DEPLOY, HOST) is None
    mount.write_text(json.dumps(expected))
    assert render_neon.read(DEPLOY, HOST) == expected
    invalid = [
        {"revision": "3" * 40},
        {"host": "other.onrender.com"},
        {"expires": True},
        {"expires": int(time.time()) + 3700},
        {"extra": 1},
        {"project": ""},
        {"profile": {}},
    ]
    for patch in [
        {"user": "mudichachu_app"},
        {"user": "neondb_owner"},
        {"sslmode": "disable"},
        {"host": "127.0.0.1"},
        {"host": "ep-fake-pooler.us-west-2.aws.neon.tech"},
        {"host": "ep-not-real.neon.tech.example.org"},
        {"port": 8080},
    ]:
        invalid.append({"profile": expected["profile"] | patch})
    for patch in invalid:
        mount.write_text(json.dumps(expected | patch))
        with pytest.raises(ValueError) as exc:
            render_neon.read(DEPLOY, HOST)
        assert FAKE not in str(exc.value)
    mount.write_text(json.dumps(expected))
    for name in [
        "DESK_WINDOW",
        "PGHOSTADDR",
        "PGPASSWORD",
        "DATABASE_URL",
        "SARVAM_API_KEY",
    ]:
        with pytest.raises(ValueError):
            render_desk.application(DEPLOY | {name: "unused"}, tmp_path)
    mount.write_text(json.dumps(expected | {"expires": int(time.time()) - 1}))
    with client(render_desk.application(DEPLOY, tmp_path)) as c:
        assert c.get("/health").json()["window"] == "closed"
        assert c.get("/api/state").status_code == 403
    assert list(tmp_path.iterdir()) == [mount]


def test_mount_rejects_escape_duplicates_and_oversize(tmp_path, monkeypatch):
    from scripts import render_neon

    folder = tmp_path / "mounted"
    folder.mkdir()
    secret = folder / "desk-access.json"
    monkeypatch.setattr(render_neon, "SECRET", secret)
    other = tmp_path / "untrusted"
    other.write_text(json.dumps(fixture()))
    secret.symlink_to(other)
    with pytest.raises(ValueError):
        render_neon.read(DEPLOY, HOST)
    secret.unlink()
    for raw in ('{"host":"other",' + json.dumps(fixture())[1:], "x" * 16385):
        secret.write_text(raw)
        with pytest.raises(ValueError):
            render_neon.read(DEPLOY, HOST)
    secret.unlink()
    os.mkfifo(secret)
    with pytest.raises(ValueError):
        render_neon.read(DEPLOY, HOST)
