import pytest

from app.domain import Fact, verify
from app.provider import Unavailable, configured, strict
from app.review import parsed


def test_missing_grant_and_key(monkeypatch):
    monkeypatch.setenv("MUDICHACHU_MODE", "live")
    monkeypatch.delenv("GRANT_CONFIRMED", raising=False)
    with pytest.raises(Unavailable):
        configured()
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.setenv("GRANT_CONFIRMED", "yes")
    with pytest.raises(Unavailable):
        configured()


def test_missing_pilot_flag_cannot_open_event_budget(monkeypatch):
    monkeypatch.setenv("MUDICHACHU_MODE", "live")
    monkeypatch.setenv("SARVAM_API_KEY", "dummy")
    monkeypatch.setenv("GRANT_CONFIRMED", "yes")
    monkeypatch.delenv("MUDICHACHU_PILOT", raising=False)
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


@pytest.mark.parametrize(
    "source,quote",
    [
        ("Requested 21 July 2028", "1 July 2028"),
        ("Requested 1 July 20289", "1 July 2028"),
        ("Requested 2028-07-010", "2028-07-01"),
    ],
)
def test_partial_date_boundaries(source, quote):
    f = Fact(
        kind="date",
        role="request_date",
        label="Requested",
        value="2028-07-01",
        source_id="s1",
        quote=quote,
    )
    with pytest.raises(ValueError):
        verify(f, source, "certificate")


def test_duplicate_origin_and_oversize():
    from fastapi.testclient import TestClient

    from app.main import ORIGIN, create

    with TestClient(create(), base_url=ORIGIN) as c:
        nonce = c.get("/api/state").json()["nonce"]
        h = [("origin", ORIGIN), ("x-nonce", nonce)]
        assert (
            c.post(
                "/api/reset",
                headers=h + [("origin", "https://example.org")],
                json={"revision": 0},
            ).status_code
            == 403
        )
        assert c.post("/api/hear", headers=h, content=bytes(1060001)).status_code == 413
        assert (
            c.post("/api/reset", headers=h, json={"revision": False}).status_code == 409
        )


def test_other_date_preserves_label_and_year():
    from app.domain import check, decorate

    f = Fact(
        kind="date",
        role="other",
        label="Meeting date",
        source_id="s1",
        quote="18 April 2027",
        value="2027-04-18",
    )
    verify(f, "Meet on 18 April 2027", "general")
    row = decorate(f, "fact_1")
    assert row["line"] == "Meeting date: 18 April 2027."
    assert check("Meeting", row["line"].replace("2027", "2028"), [row])[0]


def test_ledger_initializer_refuses_overwrite(tmp_path, monkeypatch):
    import runpy

    monkeypatch.chdir(tmp_path)
    path = tmp_path / ".local" / "calls.json"
    with pytest.warns(RuntimeWarning, match="sys.modules"):
        runpy.run_module("app.provider", run_name="__main__")
    assert strict(path.read_bytes())["llm"] == 0
    path.write_bytes(b"prior ledger")
    with (
        pytest.warns(RuntimeWarning, match="sys.modules"),
        pytest.raises(FileExistsError),
    ):
        runpy.run_module("app.provider", run_name="__main__")
    assert path.read_bytes() == b"prior ledger"


def test_no_content_type_confusion():
    from app.fixtures import Offline
    from eval.pilot import session

    with session(Offline()) as client:
        state = client.get("/api/state").json()
        h = {"x-nonce": state["nonce"], "content-type": "text/plain"}
        assert (
            client.post("/api/reset", content='{"revision":0}', headers=h).status_code
            == 415
        )
        assert client.get("/api/state").json() == state


def test_currency_words_are_explicit_and_bounded():
    base = Fact(
        label="Claim",
        kind="amount",
        role="amount",
        source_id="s1",
        value=75900,
        quote="₹759",
    )
    for quote in [
        "759 rupees",
        "759 ரூபாய்",
        "INR 759 claim",
        "₹759 reimbursement claim",
    ]:
        verify(base.model_copy(update={"quote": quote}), quote, "reimbursement")
    for bad in [
        "759 claim",
        "₹759000 claim",
        "₹759 reimbursement claim or ₹820",
        "₹759.10 claim",
        "₹7590 rupees",
        "759 cents",
        "₹759 pending approval",
        "₹759 claim 2",
    ]:
        with pytest.raises(ValueError):
            verify(base.model_copy(update={"quote": bad}), bad, "reimbursement")
    # A suffix with its own currency word must not hide more significant digits.
    for left in ("1,", "3.", "12 ", "₹1,"):
        with pytest.raises(ValueError):
            verify(
                base.model_copy(update={"quote": "759 rupees"}),
                left + "759 rupees",
                "reimbursement",
            )
