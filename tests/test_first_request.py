"""A planned item becomes a verified request without copying other intentions."""

from test_accounts import login, seed, staff
from test_continuity import editor
from test_tasks import post

from app import fixtures
from app.main import create

FIRST = fixtures.refund.replace("2,450", "3,660")
OMITTED = "Book a library appointment about the missing atlas."


class Planner(fixtures.Offline):
    live = True

    async def chat(self, task, data):
        if task == "plan":
            assert data["source"] == FIRST + " " + OMITTED
            return {"quotes": [FIRST, OMITTED]}
        return await super().chat(task, data)


def test_from_selected_intent_to_an_office_resolution(tmp_path):
    path, keys = seed(tmp_path)
    app = create(Planner(), task_path=path, accounts=True)
    student, clerk = login(app, keys[0]), login(app, keys[2])
    post(student, "plan", ai=True, text=FIRST + " " + OMITTED)
    post(student, "accept", choices=["Check travel claim", None])
    post(student, "priority", 1, index=0)
    post(student, "schedule", 2, index=0, text="2031-11-24")
    post(student, "begin", 3, index=0, revision=0)
    start = editor(student)
    assert start["captured"] == FIRST
    assert start["stage"] == "input" and not start["approved"] and not start["digest"]
    assert OMITTED not in str(start)
    post(student, "submit_ticket", 3, 422, index=0)
    s = editor(student, "interpret", text=start["captured"]).json()
    assert s["workflow"] == "reimbursement"
    editor(student, "confirm", include=[i["id"] for i in s["items"]])
    s = editor(student, "draft").json()
    post(student, "save", 3, 422, digest=s["digest"])
    s = editor(student, "approve", digest=s["digest"], review=True).json()
    saved = post(student, "save", 3, digest=s["digest"])
    assert len(saved["items"]) == 1
    task = saved["items"][0]
    assert task["captured_title"] == "Check travel claim" and task["priority"]
    assert task["evidence"] == FIRST and task["due"] == "2031-11-24"
    assert task["body"] == s["body"] and task["facts"][0]["role"] == "amount"
    post(student, "save", 4, 422, digest=s["digest"])
    post(student, "begin", 4, 422, index=0, revision=s["revision"])
    assert not staff(clerk)
    post(student, "submit_ticket", 4, index=0, digest=s["digest"])
    ticket = staff(clerk)[0]
    assert ticket["subject"] == s["subject"] and ticket["body"] == s["body"]
    assert OMITTED not in str(ticket) and "Check travel claim" not in str(
        ticket
    )
    seen = staff(clerk, "seen", ticket)[0]
    note = "Collect the acknowledgement slip."
    staff(clerk, "respond", seen, decision="resolved", text=note)
    student = login(create(task_path=path, accounts=True), keys[0])
    post(student, "suggest", 7, index=0, text=note)
    post(student, "accept", 7)
    post(student, "check", 8, index=0, part=0)
    closed = post(student, "complete", 9, index=0)["items"][0]
    assert closed["stage"] == "Completed" and closed["ticket"]["status"] == "resolved"


def test_cancel_or_concurrent_change_cannot_retarget_first_draft(tmp_path):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    c = login(app, keys[0])
    post(c, "add", text=fixtures.general)
    post(c, "begin", 1, index=0, revision=0)
    post(c, "begin", 1, 409, index=0, revision=0)
    other = login(app, keys[0])
    post(other, "delete", 1, index=0)
    post(other, "add", 2, text="Private alternative")
    assert editor(c, "interpret", text=fixtures.general).status_code == 409
    result = editor(c, "reset").json()
    assert "linked" not in result and "captured" not in result
    assert post(other, "list")["items"][0]["text"] == "Private alternative"
    post(other, "cancel", 3, index=0)
    post(other, "begin", 4, 422, index=0, revision=0)
