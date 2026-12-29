import asyncio
import json

import httpx
import pytest

from app.budget import Budget
from app.provider import Sarvam, Unavailable


class Ledger:
    def __init__(self):
        self.used = 0
        self.counts = {}
        self.down = False

    def transact_write_items(self, *, TransactItems):
        total, session = [item["Update"] for item in TransactItems]
        assert total["Key"]["id"]["S"] == "global"
        assert total["ConditionExpression"] == "#remaining >= :cost AND #blocked = :no"
        assert (
            session["ConditionExpression"]
            == "attribute_not_exists(#calls) OR #calls < :cap"
        )
        cost = int(total["ExpressionAttributeValues"][":cost"]["N"])
        key = session["Key"]["id"]["S"]
        cap = int(session["ExpressionAttributeValues"][":cap"]["N"])
        if self.down or self.used + cost > 3 or self.counts.get(key, 0) >= cap:
            raise RuntimeError("denied")
        self.used += cost
        self.counts[key] = self.counts.get(key, 0) + 1


def test_reserve_before_transport_and_fail_closed(tmp_path):
    ledger = Ledger()
    path = tmp_path / "calls.json"
    path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
    calls = []

    def transport(request):
        calls.append(ledger.used)
        return httpx.Response(429)

    for number, sid in enumerate(["a", "a", "a", "b", "b", "c"]):
        ledger.down = number == 3
        guard = Budget(ledger, "test-table", sid, {"stt": 1})
        provider = Sarvam("dummy", path, httpx.MockTransport(transport), budget=guard)
        with pytest.raises(Unavailable):
            asyncio.run(provider.send("stt", "/speech-to-text"))
    assert calls == [1, 2, 3]
    assert json.loads(path.read_text())["stt"] == 3
    for denied in ("tts", "poll", "result"):
        with pytest.raises(Unavailable):
            guard.reserve(denied)


def test_document_reads_stay_within_the_single_visitor_page_charge(tmp_path, monkeypatch):
    from test_services import extracted, live_fixture, png, upload

    ledger = Ledger()
    operations = []

    def read_document(req):
        operations.append((req.method, ledger.used))
        if req.method == "POST":
            return httpx.Response(202, json={"job_id": "abc", "status": "pending"})
        if req.url.path.endswith("/status"):
            return httpx.Response(200, json={"job_id": "abc", "status": "completed"})
        return httpx.Response(200, json=extracted())

    client, counts, service = live_fixture(tmp_path, monkeypatch, read_document)
    service.budget = Budget(ledger, "test-table", "reader", {"page": 3})
    assert upload(client, png()).status_code == 200
    assert operations == [("POST", 3), ("GET", 3), ("GET", 3)]
    recorded = json.loads(counts.read_text())
    assert recorded["page"] == recorded["poll"] == recorded["result"] == 1
