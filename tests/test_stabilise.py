import json

import pytest

from app.provider import Unavailable, reserve
from app.review import spoken_value
from app.structured import assemble


@pytest.mark.parametrize("voice", [False, True])
def test_dev_cap(tmp_path, monkeypatch, voice):
    path = tmp_path / "calls.json"
    path.write_text(json.dumps({"stt":9,"llm":75,"tts":3,"blocked":False}))
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "development")
    monkeypatch.setenv("MUDICHACHU_DEV_CEILING", "11:79:4")
    for op in (
        ["stt", "extract", "draft"] + ["stt"] * voice + ["explain", "explain", "tts"]
    ):
        reserve(path, op if op in ("stt", "tts") else "llm", op)
    before = path.read_bytes()
    for kind, op in [("tts", "tts"), ("llm", "explain"), ("llm", "draft")]:
        with pytest.raises(Unavailable):
            reserve(path, kind, op)
    assert path.read_bytes() == before


def test_inflection_and_abstention():
    assert spoken_value("Internship deadline-ah April 12-ku maathunga.") == (
        "application_deadline",
        "April 12",
    )
    for text in [
        "April 12-ku maathunga",
        "deadline-ah April 12-ku maathadheenga",
        "deadline-ah April 12 or April 15 maathunga",
    ]:
        assert spoken_value(text) is None


def test_marker_leak():
    with pytest.raises(ValueError):
        assemble(
            {
                "subject": "Status",
                "request": "Please check the confirmed request date.",
            },
            [{"role": "request_date", "token": "{{fact_1}}"}],
        )


@pytest.mark.parametrize("bound", ["", "-1:78:4", "999:78:4", "10:74:4", "10:78"])
def test_invalid_development_ceiling_is_closed(tmp_path, monkeypatch, bound):
    path = tmp_path / "calls.json"
    path.write_text('{"stt":9,"llm":75,"tts":3,"blocked":false}')
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "development")
    monkeypatch.setenv("MUDICHACHU_DEV_CEILING", bound)
    before = path.read_bytes()
    with pytest.raises(Unavailable):
        reserve(path, "stt", "stt")
    assert path.read_bytes() == before
