"""One reviewed source, one ranking. Never persist a query or an embedding."""

import hashlib
import json
import math
import re
import secrets

from .domain import require

MODEL = "embeddinggemma-2"
PATH = "/v2/embeddings"
QUERY = "task: search result | query: "
DOCUMENT = "title: none | text: "
UNSAFE = re.compile(
    r"[\x00-\x1f\x7f\u0085\u200b\u2028-\u202e\u2066-\u2069]"
    r"|\b(?:OTP|password|passcode|api.key|UPI PIN|CVV)\b|கடவுச்சொல்|पासवर्ड|ओटीपी",
    re.IGNORECASE,
)


def selected(task, part):
    require(
        not task.get("ticket", {}).get("pending")
        and not task.get("external")
        and not task.get("link")
        and not any(r.get("conflict") for r in task.get("carry", []))
    )
    if part is None:
        row = task.get("reply")
        require(
            row
            and not row.get("transcribed")
            and row.get("channel") != "Unverified reply link"
        )
    else:
        notices = task.get("notices", [])
        require(type(part) is int and 0 <= part < len(notices))
        row = notices[part]
        require(not row.get("conflicts"))
    return row["source"]


def lines(text):
    return [v for v in re.split(r"\r\n?|\n", text) if v.strip()]


def payload(text, question):
    rows = lines(text)
    require(2 <= len(rows) <= 12 and 0 < len(question.strip()) <= 240)
    data = {
        "model": MODEL,
        "encoding_format": "float",
        "input": [QUERY + question, *(DOCUMENT + row for row in rows)],
    }
    validate(data)
    return data


def validate(data):
    require(
        type(data) is dict
        and data.keys() == {"model", "encoding_format", "input"}
        and data["model"] == MODEL
        and data["encoding_format"] == "float"
        and type(data["input"]) is list
        and 3 <= len(data["input"]) <= 13
        and len(json.dumps(data, ensure_ascii=False).encode()) <= 4096
    )
    for i, entry in enumerate(data["input"]):
        prefix = DOCUMENT if i else QUERY
        require(isinstance(entry, str) and entry.startswith(prefix))
        value = entry[len(prefix) :]
        require(value.strip() and not UNSAFE.search(value) and (i or len(value) <= 240))


def rank(result, count):
    require(
        result.get("object") == "list"
        and result.get("model") == MODEL
        and isinstance(result.get("data"), list)
        and len(result["data"]) == count
    )
    usage = result.get("usage")
    require(
        isinstance(usage, dict)
        and type(usage.get("prompt_tokens")) is int
        and 0 < usage["prompt_tokens"] == usage.get("total_tokens") <= 8192
        and usage.get("completion_tokens", 0) == 0
    )
    vectors = []
    for index, row in enumerate(result["data"]):
        require(
            isinstance(row, dict)
            and row.get("object") == "embedding"
            and type(row.get("index")) is int
            and row["index"] == index
        )
        values = row.get("embedding")
        require(
            type(values) is list
            and len(values) == 768
            and all(type(v) in (float, int) and -1.001 <= v <= 1.001 for v in values)
            and 0.98 <= math.fsum(v * v for v in values) <= 1.02
        )
        vectors.append(values)
    scores = sorted(
        (
            (math.fsum(a * b for a, b in zip(vectors[0], row)), i)
            for i, row in enumerate(vectors[1:])
        ),
        reverse=True,
    )
    # Withhold tied or nonpositive matches. Similarity never certifies a claim.
    if scores[0][0] <= 0 or scores[0][0] - scores[1][0] < 1e-6:
        return None
    return scores[0][1]


async def lookup(visitor, provider, task, owner, command, clock):
    proof = getattr(visitor, "search_consent", None)
    visitor.search_consent = None
    require(
        provider.live
        and getattr(provider, "enabled", lambda _: False)("search")
        and not getattr(visitor, "proposal", None)
    )
    text = selected(task, command.part)
    require(command.digest == hashlib.sha256(text.encode()).hexdigest())
    data = payload(text, command.text)
    bound = (
        owner,
        command.version,
        command.index,
        command.part,
        command.digest,
        hashlib.sha256(command.text.encode()).digest(),
    )
    if command.op == "find_preview":
        require(not command.ai and not command.preview)
        token = secrets.token_urlsafe(24)
        visitor.search_consent = (bound, token, clock() + 90)
        return {"lines": lines(text), "preview": token, "question": command.text}
    require(
        command.op == "find_source"
        and command.ai
        and proof
        and proof[0] == bound
        and proof[1] == command.preview
        and proof[2] > clock()
    )
    result = await provider.send("search", PATH, operation="source_find", json=data)
    return {"line": rank(result, len(data["input"])), "version": command.version}
