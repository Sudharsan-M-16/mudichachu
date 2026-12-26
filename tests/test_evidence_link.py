"""An analyzed notice can flag a discrepancy. Only the user chooses its role."""

import pytest
from test_tasks import connect

from app.fixtures import example, refund


def ready(tmp_path, text=example):
    c = connect(tmp_path / "desk")
    s = c.post("/api/interpret", json={"revision": 0, "text": text}).json()
    assert s["stage"] == "ready"
    return c, s


def read(c, text):
    return c.post("/api/notice/analyze", json={"text": text}).json()


def test_applicable_conflict_needs_a_choice_even_after_reload(tmp_path):
    c, s = ready(tmp_path)
    proposal = read(c, "Internship deadline: 18 June 2032")
    confirm = {"revision": s["revision"], "include": [row["id"] for row in s["items"]]}
    assert c.post("/api/confirm", json=confirm).status_code == 409
    state = c.get("/api/state").json()
    offer = state["notice_review"]
    assert "18 June" in offer["line"] and offer["preview"] == proposal["link"]
    assert not read(c, "Bring a photo.").get("link")
    assert c.post("/api/confirm", json=confirm).status_code == 409
    for data, status in (
        ({"review": False, "preview": proposal["link"]}, 422),
        ({"review": True, "preview": "stale"}, 409),
    ):
        assert (
            c.post("/api/dismiss", json={"revision": s["revision"], **data}).status_code
            == status
        )
    kept = c.post(
        "/api/dismiss",
        json={"revision": s["revision"], "review": True, "preview": proposal["link"]},
    ).json()
    assert kept["items"] == s["items"] and not kept.get("notice_review")
    assert (
        c.post(
            "/api/confirm", json={**confirm, "revision": kept["revision"]}
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "line",
    [
        "Reimbursement claim limit: INR 4000",
        "The claim submission fee is INR 125.",
        "The minimum amount to claim is INR 100.",
        "Unclaimed amount: INR 800",
        "Claim amount is not INR 800.",
        "Your claim would be INR 1100 if approved.",
        "Receipt total: INR 880",
    ],
)
def test_do_not_treat_policy_amounts_or_fees_as_the_students_claim(tmp_path, line):
    c, _ = ready(tmp_path, refund)
    data = read(c, line)
    assert data["notice"]["amounts"]
    assert not data.get("link")
    assert not data["comparison"]["conflicts"] and not data["comparison"]["matches"]
    assert data["comparison"]["notice_only"] and not c.get("/api/state").json().get(
        "notice_review"
    )


def test_comparison_preserves_amount_role_even_with_a_separate_fee(tmp_path):
    c, s = ready(tmp_path, refund)
    data = read(
        c, "Application fee: INR 60\nSubmitted reimbursement claim amount: INR 2400.75"
    )
    assert len(data["comparison"]["conflicts"]) == 1
    result = c.post(
        "/api/attach",
        json={"revision": s["revision"], "review": True, "preview": data["link"]},
    ).json()
    assert result["conflict"] and result["comparison"]["notice"]["value"] == 240075
    changed = c.post(
        "/api/resolve", json={"revision": result["revision"], "choice": "notice"}
    ).json()
    assert (
        next(f for f in changed["items"] if f.get("role") == "amount")["value"]
        == 240075
    )


@pytest.mark.parametrize(
    "line",
    [
        "The internship deadline is not 16 December 2030.",
        "If the internship application is accepted, fee deadline: 16 December 2030.",
        "Internship deadline: 16 December 2030 unless postponed.",
        "Internship fee payment deadline: 16 December 2030.",
        "Internship interview date: 16 December 2030.",
    ],
)
def test_other_and_negated_dates_do_not_become_an_application_deadline(tmp_path, line):
    c, _ = ready(tmp_path)
    result = read(c, line)
    assert not result.get("link") and not result["comparison"]["conflicts"]
