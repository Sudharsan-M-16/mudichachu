from test_accounts import login, seed, staff
from test_continuity import approved
from test_tasks import connect, post

from app.main import create


def test_one_preview_one_question_threaded_and_private(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student, peer, office, other = [login(app, k) for k in codes[:4]]
    s = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    question = "Will a scan of my offer letter work?"
    post(student, "question", 4, 422, text=question, index=0)
    answer = "Bring a signed offer letter.\nWe expect a decision by 13 July 2032."
    staff(office, "respond", seen, text=answer, decision="needs information")
    post(student, "question", 5, 422, text=question, index=0)
    post(student, "suggest", 5, index=0, text=answer)
    post(student, "accept", 5, roles=["document", "estimate"])
    post(student, "ask", 6, 409, index=0, preview="no")
    proposed = post(student, "question", 6, index=0, text=question)["proposal"]
    assert not staff(other) and question not in str(staff(office))
    post(peer, "ask", 0, 409, index=0, preview=proposed["preview"], text=question)
    post(
        student,
        "ask",
        6,
        409,
        index=0,
        preview=proposed["preview"],
        text=question + " yes",
    )
    proposed = post(student, "question", 6, index=0, text=question)["proposal"]
    post(student, "accept", 6, 409, preview=proposed["preview"])
    proposed = post(student, "question", 6, index=0, text=question)["proposal"]
    t = post(student, "ask", 6, index=0, text=question, preview=proposed["preview"])[
        "items"
    ][0]
    post(student, "ask", 6, 409, index=0, text=question, preview=proposed["preview"])
    assert t["body"] == s["body"] and t["checked"] == [False, False]
    routed = staff(office)[0]
    assert routed["status"] == "received" and routed["events"][-1]["text"] == question
    assert "estimate" not in str(routed) and not staff(other)
    assert (
        post(login(create(task_path=path, accounts=True), codes[0]), "list")["items"][
            0
        ]["ticket"]["events"][-1]["status"]
        == "question"
    )


def test_revised_promise_and_unfinished_requirements_survive(tmp_path):
    c = connect(tmp_path / "desk")
    post(c, "add", text="Replacement access card")
    first = "Bring your ID.\nWe will call by 9 July 2033."
    post(c, "suggest", 1, text=first, index=0)
    post(c, "accept", 1, 422, roles=["promise"])
    post(c, "suggest", 1, text=first, index=0)
    post(c, "accept", 1, 422, roles=["document", "execute"])
    post(c, "suggest", 1, text=first, index=0)
    post(c, "accept", 1, roles=["document", "promise"])
    changed = "If the register matches, we can call on 11 July 2033."
    post(c, "suggest", 2, text=changed, index=0)
    t = post(c, "accept", 2, roles=["condition"])["items"][0]
    assert t["outstanding"] == first.splitlines() and not t["due"]
    assert t["carry"][1]["role"] == "promise"
    assert t["carry"][1]["source"] == first
    assert t["reply"]["roles"] == ["condition"]
    post(c, "resolve", 3, 422, index=0, part=1, decision="approved")
    post(c, "resolve", 3, index=0, part=1, decision="superseded")
    t = post(c, "check", 4, index=0, part=0)["items"][0]
    assert t["carry"][0]["role"] == "document"
    assert any(
        e.get("evidence") == "We will call by 9 July 2033."
        and e["event"] == "superseded"
        for e in t["history"]
    )
    post(c, "complete", 5, 422, index=0)
    post(c, "resolve", 5, index=0, part=0)
    assert post(c, "complete", 6, index=0)["items"][0]["stage"] == "Completed"
