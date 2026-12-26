from test_tasks import connect, post


def editor(c, action=None, **data):
    state = c.get("/api/state").json()
    if not action:
        return state
    return c.post("/api/" + action, json={"revision": state["revision"], **data})


def approved(c):
    s = editor(c)
    s = editor(c, "interpret", text=s["example"]).json()
    editor(c, "confirm", include=[i["id"] for i in s["items"]])
    s = editor(c, "draft").json()
    editor(c, "correct", text="January 15", fact_id="fact_2")
    s = editor(c, "accept").json()
    s = editor(c, "approve", digest=s["digest"], review=True).json()
    post(c, "save", digest=s["digest"])
    post(c, "waiting", 1, index=0)
    return s


def test_linked_review_after_restart(tmp_path):
    path = tmp_path / "tasks.db"
    a = connect(path)
    old = approved(a)
    c = connect(path)
    c.cookies.set("desk_owner", a.cookies["desk_owner"])
    post(c, "prepare", 2, index=0, revision=0)
    s = editor(c)
    assert "15 January 2027" in s["body"] and "12 December 2026" in s["body"]
    assert s["digest"] != old["digest"] and not s["approved"] and not s["audio"]
    assert editor(c, "copy", digest=s["digest"]).status_code != 200
    assert editor(c, "approve", digest=s["digest"], review=True).status_code == 200
    saved = post(c, "save", 2, digest=s["digest"])
    assert len(saved["items"]) == 1
    assert saved["items"][0]["messages"][0]["body"] == s["body"]
    assert saved["items"][0]["body"] == old["body"]
    post(c, "suggest", 3, index=0, text="Bring original invoice")
    post(c, "accept", 3)
    assert editor(c, "copy", digest=s["digest"]).status_code == 409
    post(c, "prepare", 4, index=0, revision=0, status=409)
    post(c, "prepare", 4, index=0, revision=s["revision"])
    assert not editor(c)["approved"] and "invoice" in editor(c)["context"]


def test_dont_drop_unfinished_work(tmp_path):
    c = connect(tmp_path / "tasks.db")
    post(c, "add", text="Claim")
    for i, text in enumerate(["Bring passport\nBring ID", "Bring the form"]):
        post(c, "suggest", 1 + i, index=0, text=text)
        t = post(c, "accept", 1 + i)["items"][0]
    assert t["outstanding"] == ["Bring passport", "Bring ID"]
    post(c, "check", 3, index=0, part=0)
    post(c, "complete", 4, index=0, status=422)
    post(c, "resolve", 4, index=0, part=0)
    post(c, "resolve", 5, index=0, part=0)
    post(c, "complete", 6, index=0)


def test_deadline_and_cookie(tmp_path):
    c = connect(tmp_path / "tasks.db")
    c.cookies.set("desk_owner", "chosen")
    res = c.post("/api/tasks", json={"version": 0, "op": "add", "text": "Pay fees"})
    assert res.cookies["desk_owner"] != "chosen"
    c.cookies.delete("desk_owner")
    c.cookies.set("desk_owner", res.cookies["desk_owner"])
    post(c, "deadline", 1, index=0, text="2032-04-12")
    post(c, "schedule", 2, index=0, text="2032-04-13", status=422)
    post(c, "schedule", 2, index=0, text="2032-04-11")
    post(c, "deadline", 3, index=0, text="2032-04-09", status=422)


def test_prepare_sanitizes_subject_and_preserves_nonce(tmp_path):
    c = connect(tmp_path / "tasks.db")
    initial_nonce = editor(c)["nonce"]
    long_title = "Follow up {secret}\n" + ("A" * 160)
    post(c, "add", text=long_title, category="finance", priority=True)
    post(c, "prepare", 1, index=0, revision=0)
    s = editor(c)
    assert s["nonce"] == initial_nonce
    assert s["subject"] == "Request for an update"
    assert not s["approved"] and s["linked"]["version"] == 1
    assert editor(c, "approve", digest=s["digest"], review=True).status_code == 200


def test_sqlite_future_schema_and_corruption_fail_closed(tmp_path):
    import sqlite3

    future_db = tmp_path / "future.db"
    with sqlite3.connect(future_db) as db:
        db.execute("PRAGMA user_version = 99")
    c = connect(future_db)
    c.cookies.set("desk_owner", "a" * 43)
    res = c.post("/api/tasks", json={"version": 0, "op": "list"})
    assert res.status_code == 503

    corrupt_db = tmp_path / "corrupt.db"
    corrupt_db.write_bytes(b"not a sqlite database file")
    c2 = connect(corrupt_db)
    c2.cookies.set("desk_owner", "b" * 43)
    res2 = c2.post("/api/tasks", json={"version": 0, "op": "list"})
    assert res2.status_code == 503


def test_desk_export_priority_category_and_suppression(tmp_path):
    c = connect(tmp_path / "tasks.db")
    post(c, "add", text="Invoice mismatch", category="finance", priority=True)
    post(c, "waiting", 1, index=0)
    listed = post(c, "list", 2)["items"][0]
    assert listed["category"] == "finance" and listed["priority"] is True
    assert listed["follow_up"]["state"] == "recently_sent"
    assert listed["follow_up"]["suppressed"] is True
    post(c, "priority", 2, index=0)
    post(c, "category", 3, index=0, category="hr")
    exported = post(c, "export", 4)
    assert exported["schema_version"] == 1 and exported["count"] == 1
    assert exported["items"][0]["category"] == "hr"
    assert exported["items"][0]["priority"] is False


def test_saved_approval_is_not_a_new_claim_of_sending():
    import time

    from app.tasks import follow_up_status

    now = int(time.time())
    task = {
        "stage": "Waiting",
        "history": [
            {"event": "waiting", "time": now - 172800},
            {"event": "saved approved response", "time": now},
        ],
    }
    assert follow_up_status(task)["state"] == "ready"
    task["history"].append({"event": "waiting", "time": now})
    assert follow_up_status(task)["state"] == "recently_sent"


def test_calendar_changes_preserve_uid_cancel_and_replace(tmp_path):
    c = connect(tmp_path / "events.db")
    post(c, "add", text="Private invoice subject")
    first = post(c, "schedule", 1, index=0, text="2030-05-17")["items"][0]["reminder"]
    assert first["sequence"] == 0 and len(first["uid"]) == 32
    same = post(c, "schedule", 2, index=0, text="2030-05-17")["items"][0]
    assert first == same["reminder"]
    updated = post(c, "schedule", 3, index=0, text="2030-05-16")["items"][0]
    assert updated["reminder"] == {"uid": first["uid"], "sequence": 1}
    post(c, "schedule", 3, index=0, text="2030-05-18", status=409)
    assert "reminder" not in post(c, "schedule", 4, index=0)["items"][0]
    fresh = post(c, "schedule", 5, index=0, text="2030-05-18")["items"][0]
    assert first["uid"] != fresh["reminder"]["uid"]
    assert "reminder" not in post(c, "complete", 6, index=0)["items"][0]
