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


@pytest.fixture
def target(setup, monkeypatch):
    _, ledger = setup
    for key in ("SARVAM_API_KEY", "GRANT_CONFIRMED", "MUDICHACHU_VOICE_GRANT", "MUDICHACHU_PILOT"):
        monkeypatch.delenv(key, raising=False)
    for name, value in {
        "ORG": "fictional-org",
        "WORKSPACE": "fictional-workspace",
        "APP": "fictional-agent",
        "VERSION": "5",
        "POLICY": "committed-v5-reviewed-60s-no-external-actions",
        "ENDPOINT": "wss://test.sarvam.ai/fixture",
    }.items():
        monkeypatch.setenv("MUDICHACHU_AGENT_" + name, value)
    monkeypatch.setattr(pilot, "workspace_key", lambda: pytest.fail("Read a key"))
    return ledger


def test_target_review_does_not_issue_a_grant_or_read_credentials(target, monkeypatch, capsys):
    before = target.read_bytes()
    monkeypatch.setattr(pilot, "modules", lambda: pytest.fail("Opened SDK archive"))
    monkeypatch.setattr("sys.argv", ["conversation_pilot", "check-target"])
    pilot.main()
    report = capsys.readouterr().out
    assert "V5" in report and "offline" in report
    assert "test.sarvam" not in report and "fictional" not in report
    with pytest.raises(ValueError):
        pilot.configuration()
    assert before == target.read_bytes()
    assert not target.with_suffix(".voice-agent.json").exists()


@pytest.mark.parametrize(("setting", "invalid"), [
    ("VERSION", "6"),
    ("POLICY", "committed-v5-reviewed-60s-no-tools"),
    ("POLICY", ""),
    ("WORKSPACE", "a/b"),
    ("ENDPOINT", ""),
    ("ENDPOINT", "wss://test.sarvam.ai/fixture?signed=value"),
    ("ENDPOINT", "wss://apps.sarvam.ai/api/app-runtime/channels/smartflo/call"),
    ("ENDPOINT", "wss://api.sarvam.ai/text-to-speech/ws"),
    ("ENDPOINT", "wss://test.sarvam.ai.invalid/fixture"),
])
def test_wrong_target_rejected_before_approval(target, monkeypatch, setting, invalid):
    monkeypatch.setenv("MUDICHACHU_AGENT_" + setting, invalid)
    with pytest.raises(ValueError):
        pilot.deployment()
    assert not target.with_suffix(".voice-agent.json").exists()


def test_missing_or_signed_endpoint_has_no_fallback_or_private_output(target, monkeypatch, capsys):
    monkeypatch.setattr("sys.argv", ["conversation_pilot", "check-target"])
    for value in (None, "wss://test.sarvam.ai/fixture?signed=private-example"):
        if value is None:
            monkeypatch.delenv("MUDICHACHU_AGENT_ENDPOINT")
        else:
            monkeypatch.setenv("MUDICHACHU_AGENT_ENDPOINT", value)
        with pytest.raises(SystemExit) as error:
            pilot.main()
        assert error.value.code == 2
        report = capsys.readouterr()
        assert not report.out and "unsigned browser endpoint" in report.err
        assert "private-example" not in report.err and "fictional" not in report.err
    assert not target.with_suffix(".voice-agent.json").exists()


def test_preparation_checks_same_target_with_separate_approval(target, monkeypatch):
    for setting, value in {
        "MUDICHACHU_WORKSPACE": "accounts",
        "MUDICHACHU_DB": str(target.with_suffix(".db")),
        "MUDICHACHU_PILOT": "1",
        "GRANT_CONFIRMED": "yes",
        "MUDICHACHU_VOICE_GRANT": "reviewed-conversation",
    }.items():
        monkeypatch.setenv(setting, value)
    assert pilot.configuration() == (target.with_suffix(".db"), pilot.deployment())
    monkeypatch.setenv("MUDICHACHU_AGENT_VERSION", "6")
    with pytest.raises(ValueError):
        pilot.configuration()
