import pytest

from app.domain import Fact, verify
from app.provider import Unavailable, configured, strict
from app.review import parsed


def test_missing_grant_and_key(monkeypatch):
    monkeypatch.setenv("MUDICHACHU_MODE", "live")
    monkeypatch.delenv("GRANT_CONFIRMED", raising=False)
    with pytest.raises(Unavailable):
        configured()
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.setenv("GRANT_CONFIRMED", "yes")
    with pytest.raises(Unavailable):
        configured()


def test_confusing_json():
    for raw in [
        '{"state":1,"state":2}',
        "[{}]",
        '{"subject":"\\ud800"}',
        '{"value":NaN}',
    ]:
        with pytest.raises(ValueError):
            strict(raw)


def test_precise_date():
    for quote in [
        "December 12, 2026",
        "12 December 2026",
        "December 12 2026",
        "December 12th, 2026",
        "2026-12-12",
    ]:
        f = Fact(
            kind="date",
            role="request_date",
            label="Requested",
            value="2026-12-12",
            source_id="s1",
            quote=quote,
        )
        verify(f, "I requested it on " + quote, "certificate")
    with pytest.raises(ValueError):
        parsed({"kind": "date", "value": "2027-01-10"}, "February 29")


def test_partial_amount():
    f = Fact(
        kind="amount",
        role="amount",
        label="Claim",
        value=200,
        source_id="s1",
        quote="₹2",
    )
    with pytest.raises(ValueError):
        verify(f, "I submitted a claim for ₹2,450.", "reimbursement")


def test_hidden_controls():
    with pytest.raises(ValueError):
        Fact(
            kind="date",
            role="other",
            label="Deadline\u202e",
            value="2026-01-01",
            source_id="s1",
            quote="January 1, 2026",
        )
