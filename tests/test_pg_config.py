"""The optional driver stays out of public and personal installations."""

import json

import pytest

from app import postgres


def test_private_profile_fails_closed(tmp_path):
    path = tmp_path / "db.json"
    marker = "do-not-log-this-password"
    obj = {
        "host": "ep-host.us-west-2.aws.neon.tech",
        "dbname": "neondb",
        "port": 5432,
        "user": "mudichachu_app",
        "password": marker,
    }
    path.write_text(json.dumps(obj))
    path.chmod(0o644)
    with pytest.raises(ValueError):
        postgres.settings(path)
    path.chmod(0o600)
    profile = postgres.settings(path)
    assert profile["sslmode"] == "verify-full"
    assert profile["sslrootcert"] == "system"
    for override in (
        {"host": "db.neon.tech.attacker.invalid"},
        {"sslmode": "disable"},
        {"options": "-c search_path=outside"},
        {"host": "localhost"},
        {"user": "postgres://user"},
        {"dbname": "db password=bad"},
    ):
        path.write_text(json.dumps(obj | override))
        with pytest.raises(ValueError) as e:
            postgres.settings(path)
        assert marker not in str(e.value)
    path.write_text(json.dumps(obj))
    link = tmp_path / "link"
    link.symlink_to(path)
    with pytest.raises(ValueError):
        postgres.settings(link)
