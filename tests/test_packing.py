"""A bag check is private to the requester. It cannot confirm anything for the office."""

from test_tasks import connect, post

SOURCE = "Bring your original ID.\nCollect your certificate at Counter 3 on 12 April 2032 from 9 AM to 2 PM."
BAG = {"packed": [0], "person": "self", "current": True}


def test_packing_is_a_private_versioned_note_not_completion(tmp_path):
    db = tmp_path / "desk.db"
    user = connect(db)
    post(user, "add", text="Certificate")
    post(user, "packing", 1, status=422, index=0, packing=BAG)
    post(user, "suggest", 1, index=0, text=SOURCE)
    post(user, "accept", 1, roles=["document", "action"])
    for invalid in (
        dict(BAG, ready=True),
        dict(BAG, packed=[0, 0]),
        dict(BAG, packed=[-1]),
        dict(BAG, packed=[True]),
        dict(BAG, packed=[2]),
        dict(BAG, person="staff"),
    ):
        post(user, "packing", 2, status=422, index=0, packing=invalid)
    result = post(user, "packing", 2, index=0, packing=BAG)["items"][0]
    assert result["checked"] == [False, False]
    assert result["packing"]["packed"] == [0] and result["packing"]["time"] > 0
    assert result["stage"] == "Action required" and not result["due"]
    post(user, "packing", 2, status=409, index=0, packing=BAG)
    post(user, "complete", 3, status=422, index=0)
    other = connect(db)
    assert post(other, "list")["items"] == []
    post(other, "packing", 3, status=409, index=0, packing=BAG)
    reopened = connect(db)
    reopened.cookies.set("desk_owner", user.cookies["desk_owner"])
    assert post(reopened, "list")["items"][0]["packing"] == result["packing"]
    post(reopened, "suggest", 3, index=0, text="Do not collect until further notice.")
    updated = post(reopened, "accept", 3)["items"][0]
    assert "packing" not in updated
    assert updated["outstanding"] == SOURCE.splitlines()
    post(user, "packing", 3, status=409, index=0, packing=BAG)


def test_checking_steps_cannot_manufacture_or_move_a_packing_record(tmp_path):
    user = connect(tmp_path / "desk.db")
    post(user, "add", text="Receipt pickup")
    post(user, "suggest", 1, index=0, text=SOURCE)
    post(user, "accept", 1)
    post(user, "packing", 2, index=0, packing=BAG)
    t = post(user, "check", 3, index=0, part=0)["items"][0]
    assert t["packing"]["packed"] == [0]
    post(user, "check", 4, index=0, part=1)
    done = post(user, "complete", 5, index=0)["items"][0]
    assert "packing" not in done
    post(user, "packing", 6, status=422, index=0, packing=BAG)
    assert "packing" not in post(user, "reopen", 6, index=0)["items"][0]


def test_packing_is_never_an_office_event_and_new_question_invalidates_it(tmp_path):
    from test_accounts import login, seed, staff
    from test_continuity import approved

    from app.main import create

    db, keys = seed(tmp_path)
    app = create(task_path=db, accounts=True)
    student, peer, office, outsider = (login(app, k) for k in keys[:4])
    s = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    staff(office, "respond", seen, decision="resolved", text=SOURCE)
    post(student, "suggest", 5, index=0, text=SOURCE)
    post(student, "accept", 5, roles=["document", "action"])
    snapshot = staff(office)
    post(student, "packing", 6, index=0, packing=BAG)
    assert staff(office) == snapshot
    assert not post(peer, "list")["items"] and not staff(outsider)
    query = "Can I bring an alternative ID?"
    note = post(student, "question", 7, index=0, text=query)["proposal"]
    task = post(student, "ask", 7, index=0, text=query, preview=note["preview"])[
        "items"
    ][0]
    assert "packing" not in task and task["ticket"]["status"] == "received"
    assert task["reply"]["source"] == SOURCE
    assert staff(office)[0]["events"][-1]["text"] == query
    post(student, "packing", 7, status=409, index=0, packing=BAG)
    post(office, "packing", 8, status=403, index=0, packing=BAG)


def test_packing_is_reset_after_first_approved_request(tmp_path):
    from test_continuity import approved

    from app.tasks import save_first

    c = connect(tmp_path / "desk.db")
    state = approved(c)
    t = {
        "history": [],
        "text": "Collect",
        "packing": BAG,
        "outstanding": [SOURCE.splitlines()[0]],
    }
    save_first([t], t, state)
    assert "packing" not in t
