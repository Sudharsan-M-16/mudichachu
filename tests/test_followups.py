"""An unanswered ticket can receive one reviewed, rate-limited question at a time."""

from datetime import date, timedelta

import pytest
from test_accounts import login, seed, staff
from test_continuity import approved
from test_tasks import post

from app import tasks
from app.main import create


def waiting(tmp_path):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student = login(app, keys[0])
    req = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=req["digest"])
    return student, login(app, keys[2])


def test_scheduled_check_routes_reviewed_text_and_preserves_ticket(tmp_path):
    c, off = waiting(tmp_path)
    body = staff(off)[0]["body"]
    question = "Could you confirm whether the request has reached the right desk?"
    post(c, "question", 3, 422, index=0, text=question)
    after = post(c, "schedule", 3, index=0, text=date.today().isoformat())
    assert after["items"][0]["follow_up"]["offer"] == "status"
    p = post(c, "question", 4, index=0, text=question)["proposal"]
    assert p["offer"] == "status" and len(staff(off)[0]["events"]) == 1
    post(c, "ask", 4, 409, index=0, text="other", preview=p["preview"])
    p = post(c, "question", 4, index=0, text=question)["proposal"]
    sent = post(c, "ask", 4, index=0, text=question, preview=p["preview"])
    assert sent["items"][0]["follow_up"]["suppressed"]
    assert sent["items"][0]["history"][-1]["event"] == "Follow-up shared with office"
    t = staff(off)[0]
    assert t["events"][-1]["text"] == question and t["body"] == body
    assert t["status"] == "received" and len(t["events"]) == 2
    post(c, "ask", 4, 409, index=0, text=question, preview=p["preview"])
    post(c, "question", 5, 422, index=0, text=question)
    post(c, "schedule", 5, index=0, text=(date.today() - timedelta(days=1)).isoformat())
    post(c, "question", 6, 422, index=0, text=question)


def test_unanswered_nudge_cannot_replace_a_new_office_reply(tmp_path):
    c, off = waiting(tmp_path)
    seen = staff(off, "seen", staff(off)[0])[0]
    post(c, "deadline", 4, index=0, text=date.today().isoformat())
    text = "Is there a better contact for this request?"
    p = post(c, "question", 5, index=0, text=text)["proposal"]
    staff(off, "respond", seen, decision="needs information", text="Bring the receipt.")
    post(c, "ask", 5, 409, index=0, preview=p["preview"], text=text)
    t = post(c, "list")["items"][0]
    assert (
        t["follow_up"]["suppressed"] and t["ticket"]["pending"] == "Bring the receipt."
    )
    assert not any(e["text"] == text for e in staff(off)[0]["events"])


@pytest.mark.parametrize(
    "age,previous,expected",
    [
        (1, "received", None),
        (3, "received", "status"),
        (3, "question", "contact"),
        (1, "question", None),
    ],
)
def test_elapsed_time_and_request_for_routing_are_distinct(age, previous, expected):
    t = tasks.item("Leave status")
    t["ticket"] = {
        "events": [{"time": int(tasks.time.time()) - 86400 * age, "status": previous}],
        "version": 2,
        "status": "seen",
        "pending": "",
    }
    before = repr(t)
    assert tasks.follow_up_status(t).get("offer") == expected
    assert repr(t) == before
    for patch in (
        {"checked": [False]},
        {"stage": "Completed"},
        {"outstanding": ["receipt"]},
        {"external": {"text": "pending"}},
        {"due": (date.today() + timedelta(days=4)).isoformat()},
    ):
        assert not tasks.follow_up_status({**t, **patch}).get("offer")
