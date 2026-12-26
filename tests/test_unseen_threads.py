"""Recovery scenarios frozen before the thread implementation. No real users or calls."""

import httpx
from fastapi.testclient import TestClient
from test_accounts import login, seed, staff
from test_continuity import approved, editor
from test_reply_links import grant, visit
from test_tasks import connect, post
from test_thread_voice import gateway, note

from app.main import ORIGIN, create


def test_conditional_lab_advance_and_revised_receipt(tmp_path):
    path = tmp_path / "lab.db"
    c = connect(path)
    post(c, "add", text="Lab advance", category="finance")
    text = "Bring your ID.\nIf required, bring the ledger copy.\nSubmit the receipt by 13 March 2033.\nWe expect to respond on 16 March 2033 if the supervisor signs."
    p = post(c, "suggest", 1, index=0, text=text)["proposal"]
    assert p["quotes"] == text.splitlines()
    post(c, "accept", 1, roles=["document", "condition", "document", "condition"])
    post(c, "check", 2, index=0, part=1)
    revised = "Receipt deadline changed to 14 March 2033."
    post(c, "suggest", 3, index=0, text=revised)
    t = post(c, "accept", 3, roles=["clarify"])["items"][0]
    assert not t["due"] and not t["deadline"]
    assert t["outstanding"] == [text.splitlines()[i] for i in (0, 2, 3)]
    row = post(c, "resolve", 4, index=0, part=1, decision="superseded")["items"][0]
    assert row["outstanding"] == [text.splitlines()[0], text.splitlines()[3]]
    assert row["prior"][-1]["source"] == text
    post(c, "complete", 5, 422, index=0)


def test_bursary_revoke_question_edit_and_isolation(tmp_path):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student, peer, office, elsewhere = [login(app, k) for k in keys[:4]]
    s = approved(student)
    guest = TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN})
    key = grant(student, s)
    visit(guest, key)
    post(student, "revoke_link", 3, index=0)
    visit(guest, key, 410)
    post(student, "submit_ticket", 4, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    text = "For the bursary, confirm your placement dates and handover contact."
    staff(office, "respond", seen, decision="needs information", text=text)
    post(student, "suggest", 7, index=0, text=text)
    post(student, "accept", 7, roles=["action"])
    draft = "தொடக்கத் தேதி மட்டும் போதுமா?"
    revised = "தொடக்கத் தேதியும் முடிவுத் தேதியும் வேண்டுமா?"
    p = post(student, "question", 8, index=0, text=draft)["proposal"]
    post(student, "ask", 8, 409, index=0, text=revised, preview=p["preview"])
    p = post(student, "question", 8, index=0, text=revised)["proposal"]
    post(student, "ask", 8, index=0, text=revised, preview=p["preview"])
    assert staff(office)[0]["events"][-1]["text"] == revised
    assert not post(peer, "list")["items"] and not staff(elsewhere)
    seen = staff(office, "seen", staff(office)[0])[0]
    text = "Both dates, please."
    staff(office, "respond", seen, decision="needs information", text=text)
    post(student, "suggest", 11, index=0, text=text)
    post(student, "accept", 11, roles=["action"])
    ask = "क्या मैं यह जानकारी कल दे सकता हूँ?"
    p = post(student, "question", 12, index=0, text=ask)["proposal"]
    post(student, "ask", 12, index=0, text=ask, preview=p["preview"])
    assert staff(office)[0]["events"][-1]["text"] == ask


def test_voice_revision_race_and_attachment_claim(tmp_path):
    path = tmp_path / "desk.db"
    claim = "I have attached the invoice."

    def transport(request):
        post(second, "category", 1, index=0, category="operations")
        return httpx.Response(200, json={"transcript": claim})

    first = connect(path, gateway(tmp_path, transport))
    post(first, "add", text="Travel voucher")
    second = connect(path)
    second.cookies.set("desk_owner", first.cookies["desk_owner"])
    assert claim not in str(note(first, 409))
    result = post(second, "list")
    assert result["version"] == 2 and claim not in str(result)
    local = connect(tmp_path / "claims.db")
    s = approved(local)
    draft = editor(
        local, "edit", subject=s["subject"], body=s["body"] + "\n" + claim
    ).json()
    assert draft["warning"] and not draft["approved"]
    assert editor(local, "copy", digest=s["digest"]).status_code != 200
    assert (
        editor(local, "approve", digest=draft["digest"], review=True).status_code != 200
    )


def test_office_closure_cannot_replace_two_steps_at_pickup(tmp_path):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    c = login(app, keys[0])
    office = login(app, keys[2])
    s = approved(c)
    post(c, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    text = "Bring the original hall ticket.\nCollect your copy at window C."
    staff(office, "respond", seen, decision="resolved", text=text)
    post(c, "complete", 5, 422, index=0)
    post(c, "suggest", 5, index=0, text=text)
    post(c, "accept", 5, roles=["document", "action"])
    post(c, "complete", 6, 422, index=0)
    post(c, "check", 6, index=0, part=0)
    after = login(create(task_path=path, accounts=True), keys[0])
    item = post(after, "list")["items"][0]
    assert item["ticket"]["status"] == "resolved" and item["checked"] == [True, False]
    post(after, "complete", 7, 422, index=0)
    post(after, "check", 7, index=0, part=1)
    post(after, "complete", 8, index=0)
    item = post(login(create(task_path=path, accounts=True), keys[0]), "list")["items"][
        0
    ]
    assert item["stage"] == "Completed" and item["body"] == s["body"]
    assert item["history"][-1]["event"] == "complete"
