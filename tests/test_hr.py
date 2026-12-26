"""Fictional local HR template, using the same editor, roles and task rows."""

from test_accounts import login, seed, staff
from test_continuity import editor
from test_tasks import post

from app.main import create
from app.workflows import workflow_catalog


def prepare_leave(student):
    sample = next(t for t in workflow_catalog("hr") if t["id"] == "hr-leave-policy")
    text = sample["sample_request"]
    state = editor(student, "interpret", text=text).json()
    assert state["stage"] == "ready" and state["recipient"] == "office"
    editor(student, "confirm", include=[i["id"] for i in state["items"]])
    draft = editor(student, "draft").json()
    assert "medical certificate" in draft["body"] and "planned leave" in draft["body"]
    assert "Dear Office Team" in draft["body"] and "professor" not in draft["body"]
    assert (
        "மருத்துவ" in editor(student, "speak", digest=draft["digest"]).json()["caption"]
    )
    approved = editor(student, "approve", digest=draft["digest"], review=True).json()
    post(student, "save", digest=approved["digest"])
    assert post(student, "list")["items"][0]["category"] == "hr"
    return post(student, "submit_ticket", 1, index=0, digest=approved["digest"])


def test_college_and_hr_share_review_and_ticket_permissions(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    employee, other, office, outsider = [login(app, k) for k in codes[:4]]
    submitted = prepare_leave(employee)
    t = submitted["items"][0]
    assert t["category"] == "hr" and t["ticket"]["status"] == "received"
    assert not staff(outsider) and not post(other, "list")["items"]
    seen = staff(office, "seen", staff(office)[0])[0]
    assert seen["body"] == t["body"]
    message = "Send the signed leave form.\nIf your dates change, attach the revised schedule."
    staff(office, "respond", seen, decision="needs information", text=message)
    state = post(employee, "list")
    post(employee, "suggest", state["version"], index=0, text=message)
    saved = post(employee, "accept", state["version"], roles=["document", "condition"])
    assert saved["items"][0]["stage"] == "Action required"
    assert saved["items"][0]["reply"]["roles"] == ["document", "condition"]
    post(employee, "complete", saved["version"], 422, index=0)
