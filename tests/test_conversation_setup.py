"""No provider, credential or personal records. The pilot alone reads its own key."""

import json
import os
import socket

import pytest

from scripts import conversation_pilot as pilot

FAKE_KEY = "fictional-key-only"


@pytest.fixture
def setup(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    folder = tmp_path / ".config" / "mudichachu"
    folder.mkdir(mode=0o700, parents=True)
    key = folder / "voice-agents.env"
    key.write_text(f"SARVAM_API_KEY='{FAKE_KEY}'\n")
    key.chmod(0o600)
    ledger = tmp_path / "calls.json"
    ledger.write_text(json.dumps({"stt": 0, "llm": 0, "tts": 0, "blocked": False}))
    monkeypatch.setattr(pilot.provider, "LEDGER", ledger)
    monkeypatch.setenv("MUDICHACHU_MODE", "offline")
    monkeypatch.setattr(socket, "create_connection", lambda *a: pytest.fail("Network"))
    return key, ledger


def test_credentials_are_private_and_never_sourced(setup, monkeypatch, capsys):
    key, ledger = setup
    monkeypatch.setenv("SARVAM_API_KEY", "separate-project-value")
    assert pilot.workspace_key() == FAKE_KEY
    assert os.getenv("SARVAM_API_KEY") == "separate-project-value"
    original = (ledger.read_bytes(), key.read_bytes())
    monkeypatch.delenv("SARVAM_API_KEY")
    pilot.check_local()
    assert not os.getenv("SARVAM_API_KEY")
    assert original == (ledger.read_bytes(), key.read_bytes())
    assert not ledger.with_suffix(".voice-agent.json").exists()
    assert FAKE_KEY not in str(capsys.readouterr())


@pytest.mark.parametrize("mode", ["public", "link", "hardlink", "folder", "fifo", "missing"])
def test_reject_insecure_key_even_when_other_credentials_exist(setup, monkeypatch, mode):
    key, _ = setup
    monkeypatch.setenv("SARVAM_API_KEY", "never-use-this")
    if mode == "public":
        key.chmod(0o640)
    elif mode == "folder":
        key.parent.chmod(0o777)
    elif mode == "hardlink":
        key.with_suffix(".copy").hardlink_to(key)
    elif mode == "link":
        key.symlink_to(key.rename(key.with_suffix(".copy")))
    else:
        key.unlink()
        if mode == "fifo":
            os.mkfifo(key)
    with pytest.raises(ValueError, match="Voice Agents credential"):
        pilot.workspace_key()


@pytest.mark.parametrize("value", [
    "", "SARVAM_API_KEY=", "export SARVAM_API_KEY=fail",
    "SARVAM_API_KEY=first\nSARVAM_API_KEY=second",
    "SARVAM_API_KEY=$(touch control)", "SARVAM_API_KEY=abc\rOther: bad",
    "SARVAM_API_KEY='unterminated", "SARVAM_API_KEY=wrong value",
    "SARVAM_API_KEY=" + "f" * 4096,
])
def test_reject_ambiguous_or_executable_content(setup, value, capsys):
    key, _ = setup
    key.write_text(value)
    with pytest.raises(ValueError, match="^Voice Agents credential unavailable$"):
        pilot.workspace_key()
    assert not any(capsys.readouterr())


@pytest.mark.parametrize("failure", ["blocked", "reserved", "ambient", "live"])
def test_local_check_preserves_limits(setup, monkeypatch, failure):
    _, ledger = setup
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    side = ledger.with_suffix(".voice-agent.json")
    if failure == "blocked":
        ledger.write_text(json.dumps({"stt": 0, "llm": 0, "tts": 0, "blocked": True}))
    elif failure == "reserved":
        side.write_text("already reserved")
    elif failure == "ambient":
        monkeypatch.setenv("SARVAM_API_KEY", "not-a-workspace-key")
    else:
        monkeypatch.setenv("MUDICHACHU_MODE", "live")
    before = ledger.read_bytes()
    with pytest.raises(ValueError):
        pilot.check_local()
    assert before == ledger.read_bytes()
    if failure == "reserved":
        assert side.read_text() == "already reserved"
    else:
        assert not side.exists()
