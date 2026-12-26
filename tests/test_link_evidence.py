"""An unverified author's words and a listener's additions must stay distinguishable."""

import base64

from test_provider import audio
from test_reply_links import answer, desks, grant, visit
from test_tasks import post

from app.tasks import preserve_steps


def test_link_sources_survive_a_new_reply_and_bounded_history(tmp_path):
    _path, student, peer, _staff, snapshot, guest = desks(tmp_path)
    key = grant(student, snapshot, voice=True)
    original = "Bring one copy of the certificate."
    transcript = "We will respond by 19 October 2034."
    answer(
        guest,
        key,
        visit(guest, key)["permit"],
        text=original,
        voice=base64.b64encode(audio()).decode(),
        consent=True,
    )
    post(student, "suggest", 4, index=0, decision="link", text=original + "\n" + transcript)
    post(student, "accept", 4, roles=["document", "promise"])
    for revision in range(5, 10):
        post(student, "suggest", revision, index=0, text=f"Added note {revision}.")
        post(student, "accept", revision, roles=["status"])
    task = post(student, "list")["items"][0]
    assert len(task["prior"]) == 4
    assert task["outstanding"][:2] == [original, transcript]
    for row in task["carry"][:2]:
        assert row["channel"] == "Unverified reply link"
        assert row["original"] == original and row["transcribed"] is True
        assert "clip_id" not in row
    post(student, "resolve", 10, index=0, part=0, decision="superseded")
    entry = post(student, "export")["items"][0]
    assert entry["history"][-1]["channel"] == "Unverified reply link"
    assert entry["carry"][0]["original"] == original
    assert not post(peer, "list")["items"]


def test_last_matching_legacy_reply_is_retained_before_eviction():
    text = "Please include the receipt."
    date = "We will check on 9 June 2033."
    first = {
        "source": text + "\n" + date,
        "original": text,
        "quotes": [text, date],
        "channel": "Unverified reply link",
        "transcribed": True,
    }
    other = {"source": "Still pending.", "quotes": ["Still pending."]}
    task = {
        "outstanding": [date, text],
        "carry": [
            {"role": "promise", "source": first["source"]},
            {"role": "document", "source": text},
        ],
        "prior": [first, other, other, other],
        "reply": other,
        "checked": [True],
    }
    preserve_steps(task)
    assert first not in task["prior"]
    assert task["carry"][0]["original"] == text
    assert task["carry"][0]["channel"] == "Unverified reply link"
    assert "channel" not in task["carry"][1]
