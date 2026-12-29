"""Disposable reading, proposal and source lookup fixture, no provider network."""

from pathlib import Path
from tempfile import TemporaryDirectory

from app.main import create


class ReadingFixture:
    live = True  # Show the real review interface with a fake transport.

    def enabled(self, kind):
        return kind in ("translate", "search")

    async def chat(self, operation, data):
        if operation == "plan":
            assert data["source"] == "Ask office and Check claim"
            return {"quotes": ["Ask office", "Check claim"]}
        assert operation == "suggest"
        if data["source"] == "Send it soon":
            return {
                "kind": "unclear",
                "quotes": ["Send it soon"],
                "tamil": "எது என்று கேளுங்கள்.",
            }
        if data["source"] == "Please arrive at 9:45 AM.":
            return {
                "kind": "requires_action",
                "quotes": [data["source"]],
                "tamil": "9:45 மணிக்கு வரவும்.",
            }
        assert data["source"] == "Bring ID and form by 4 PM"
        return {
            "kind": "requires_action",
            "quotes": ["Bring ID", "form by 4 PM"],
            "tamil": "அட்டை கொண்டு வாங்க.",  # Missing 4 PM on purpose.
        }

    async def send(self, kind, path, **kwargs):
        payload = kwargs["json"]
        if kind == "search":
            assert path == "/v2/embeddings"
            assert payload["model"] == "embeddinggemma-2"
            assert kwargs["operation"] == "source_find"
            data = []
            for i in range(len(payload["input"])):
                vector = [0.0] * 768
                vector[i % 2] = 1.0
                data.append({"index": i, "object": "embedding", "embedding": vector})
            return {
                "model": "embeddinggemma-2",
                "object": "list",
                "data": data,
                "usage": {"prompt_tokens": 42, "total_tokens": 42},
            }
        assert path == "/translate" and kind == "translate"
        if payload["input"] == "Take your ID to the front desk.":
            assert payload["target_language_code"] == "ta-IN"
            return {"translated_text": "அடையாள அட்டை மற்றும் ரசீதை கொண்டு வாருங்கள்."}
        assert payload["input"] == "Bring the original ID and signed form to __M0__."
        return {
            "translated_text": {
                "ta-IN": "__M0__ அவர்களைச் சந்திக்கவும்.",  # deliberately drops both documents
                "hi-IN": "__M0__ के पास मूल पहचान पत्र और हस्ताक्षरित फ़ॉर्म लेकर आएँ।",
                "te-IN": "__M0__ దగ్గరకు రండి.",
            }[payload["target_language_code"]]
        }


temp = TemporaryDirectory()
app = create(ReadingFixture(), task_path=Path(temp.name) / "tasks.db")


@app.middleware("http")
async def mark_fixture(request, next_handler):
    result = await next_handler(request)
    result.headers["X-Fixture-Search"] = "fictional"
    return result
