"""A disposable rehearsal via the local ASGI application. No network transport."""

from contextlib import AsyncExitStack

import httpx

from app import accounts
from app.domain import require

PICKUP = (
    "Collect your certificate at Window 3 on 7 January 2027 from 10 AM to 1 PM.\n"
    "Bring your original student ID.\n"
    "If collecting for someone else, bring a signed authorization letter."
)
FORM = "Please provide a signed copy of the application.\nWe will reply by 24 December 2026."
UPDATE = "Certificate pickup has moved from Window 3 to Window 5."


async def _submit(student):
    async def edit(op, state, **args):
        response = await student.post(
            "/api/" + op, json={"revision": state["revision"], **args}
        )
        response.raise_for_status()
        return response.json()

    state = (await student.get("/api/state")).json()
    state = await edit("interpret", state, text=state["example"])
    state = await edit(
        "confirm", state, include=[item["id"] for item in state["items"]]
    )
    state = await edit("draft", state)
    state = await edit("correct", state, text="January 15", fact_id="fact_2")
    state = await edit("accept", state)
    state = await edit("approve", state, digest=state["digest"], review=True)
    for version, command in enumerate(
        [
            {"op": "save", "digest": state["digest"]},
            {"op": "waiting", "index": 0},
            {"op": "submit_ticket", "index": 0, "digest": state["digest"]},
        ]
    ):
        result = await student.post("/api/tasks", json={"version": version, **command})
        result.raise_for_status()


async def build(path):
    """Only the two built-in requests can be created. Never open an existing desk."""
    from app.main import ORIGIN, create

    require(not path.exists() and ORIGIN == "http://127.0.0.1:8000")
    transport = httpx.ASGITransport(app=create(task_path=path, accounts=True))
    async with AsyncExitStack() as stack:

        async def login(handle, role):
            key = accounts.issue(path, handle, role, "north", days=1)
            client = await stack.enter_async_context(
                httpx.AsyncClient(
                    transport=transport, base_url=ORIGIN, headers={"origin": ORIGIN}
                )
            )
            client.headers["x-nonce"] = (await client.get("/api/state")).json()["nonce"]
            response = await client.post("/api/account/login", json={"key": key})
            response.raise_for_status()
            client.headers["x-nonce"] = (await client.get("/api/state")).json()["nonce"]
            return client, accounts.lookup(path, key)

        desk, staff = await login("registrar", "staff")

        async def office(operation="list", ticket=None, **body):
            if ticket:
                body.update(id=ticket["id"], version=ticket["version"])
            response = await desk.post("/api/office", json=dict(op=operation, **body))
            response.raise_for_status()
            return response.json()["tickets"]

        for handle, decision, reply in (
            ("learner21", "resolved", PICKUP),
            ("learner22", "needs information", FORM),
        ):
            student, _ = await login(handle, "student")
            await _submit(student)
            ticket = next(t for t in await office() if t["status"] == "received")
            revised = await office("seen", ticket)
            seen = next(r for r in revised if r["id"] == ticket["id"])
            await office("respond", seen, text=reply, decision=decision)
            if decision == "resolved":
                result = await student.post(
                    "/api/tasks",
                    json={"op": "suggest", "index": 0, "version": 5, "text": reply},
                )
                result.raise_for_status()
                result = await student.post(
                    "/api/tasks",
                    json={
                        "op": "accept",
                        "version": 5,
                        "preview": result.json()["proposal"]["preview"],
                    },
                )
                result.raise_for_status()
                ready = next(r for r in await office() if r["status"] == "resolved")
                await office("announce", ready, text=UPDATE, decision="reviewed")

        rows = sorted(await office(), key=lambda r: r["status"] != "resolved")
        require(len(rows) == 2 and staff)
        selector = [
            {k: t[k] for k in ("id", "version", "awaiting_review")} for t in rows
        ]
        result = await desk.post("/api/office/handover", json={"tickets": selector})
        result.raise_for_status()
        return staff, rows, result.json()
