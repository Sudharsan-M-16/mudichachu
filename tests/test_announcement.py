"""A correction never grants completion or writes over source evidence."""

import pytest
from test_accounts import login, seed, staff
from test_continuity import approved
from test_tasks import connect, post

from app.main import create

SLOT = "Collect your certificate at Window 3 on 28 December 2026 from 9 AM to 4 PM."
SOURCE = "Bring your original student ID.\n" + SLOT
MOVE = "Certificate pickup has moved from Window 3 to Window 5."
TA = "சான்றிதழ் வழங்கும் இடம் சாளரம் 3 இலிருந்து சாளரம் 5 க்கு மாறியுள்ளது."
BAG = {"current": True, "person": "self", "packed": [0]}


def ready_desk(tmp_path):
    a = connect(tmp_path / "desk.db")
    post(a, "add", text="My certificate")
    post(a, "suggest", 1, index=0, text=SOURCE)
    post(a, "accept", 1)
    post(a, "packing", 2, index=0, packing=BAG)
    return a


def test_office_update_is_scoped_and_resets_packing_without_exposing_private_state(
    tmp_path,
):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    a, b, office, other = [login(app, key) for key in codes[:4]]
    s = approved(a)
    post(a, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    args = {"text": MOVE, "decision": "reviewed", "caption": TA, "fluent": True}
    staff(office, "announce", seen, 422, **args)
    ticket = staff(office, "respond", seen, text=SOURCE, decision="resolved")[0]
    staff(office, "announce", ticket, 422, **args)
    post(a, "suggest", 5, index=0, text=SOURCE)
    post(a, "accept", 5)
    post(a, "packing", 6, index=0, packing=BAG)
    ticket = staff(office)[0]
    staff(other, "announce", ticket, 404, **args)
    staff(a, "announce", ticket, 403, **args)
    post(a, "announce", 7, 403, index=0, text=MOVE, decision="reviewed")
    for changed in [
        {"fluent": False},
        {"caption": TA.replace("5", "8")},
        {"caption": MOVE},
        {"caption": TA + " OTP"},
        {"decision": ""},
        {"text": "OTP 3 5"},
    ]:
        staff(office, "announce", ticket, 422, **(args | changed))
    after = staff(office, "announce", ticket, **args)[0]
    assert after["status"] == "resolved"
    assert after["events"][-1]["text"] == MOVE
    assert after["events"][-1]["caption"] == TA
    assert "packing" not in str(after) and "changes" not in str(after)
    staff(office, "announce", ticket, 409, **args)
    post(a, "packing", 7, 409, index=0, packing=BAG)
    assert not post(b, "list")["items"]
    a = login(create(task_path=path, accounts=True), codes[0])
    item = post(a, "list")["items"][0]
    assert "packing" not in item and item["reply"]["source"] == SOURCE
    change = item["changes"][0]
    assert change["origin"] == "Assigned office" and change["caption"] == TA
    assert change["state"] == "pending"
    post(a, "packing", 8, 422, index=0, packing=BAG)
    post(a, "decide_update", 8, 422, index=0, decision="apply", text="Wrong source")
    reviewed = post(a, "decide_update", 8, index=0, decision="apply", text=SLOT)
    assert reviewed["items"][0]["changes"][0]["slot"] == SLOT
    assert reviewed["items"][0]["reply"]["source"] == SOURCE
    post(a, "decide_update", 9, 422, index=0, decision="apply", text=SLOT)
    post(a, "packing", 9, index=0, packing=BAG)
    assert after == staff(office)[0]


@pytest.mark.parametrize(
    "text",
    [
        MOVE.replace("Window 3", "Window 9"),
        MOVE + " Only if called.",
        MOVE.replace("5", "3"),
        "Go to Window 5 instead.",
        "Don't collect at Window 5.",
        "Window 3 opens later.",
    ],
)
def test_ambiguous_change_can_only_be_set_aside_after_review(tmp_path, text):
    c = ready_desk(tmp_path)
    post(c, "record_update", 3, index=0, text=text, decision="reviewed")
    post(c, "decide_update", 4, 422, index=0, text=SLOT, decision="apply")
    post(c, "decide_update", 4, 422, index=0)
    item = post(c, "decide_update", 4, index=0, decision="unrelated")["items"][0]
    assert "packing" not in item
    assert item["changes"][0]["state"] == "unrelated"
    assert item["changes"][0]["origin"] == "Personal transcript"


def test_completion_cannot_bypass_a_hold_even_with_old_boxes_checked(tmp_path):
    c = ready_desk(tmp_path)
    post(c, "check", 3, index=0, part=0)
    post(c, "check", 4, index=0, part=1)
    post(c, "record_update", 5, 422, index=0, text=MOVE)
    post(c, "record_update", 5, 422, index=0, text="OTP 123456", decision="reviewed")
    post(c, "record_update", 5, index=0, text=MOVE, decision="reviewed")
    for op in ("complete", "waiting", "record_update"):
        post(c, op, 6, 422, index=0, text=MOVE, decision="reviewed")
    item = post(c, "decide_update", 6, index=0, text=SLOT, decision="apply")["items"][0]
    assert item["checked"] == [True, False]
    post(c, "complete", 7, 422, index=0)
    post(c, "check", 7, index=0, part=1)
    post(c, "complete", 8, index=0)
