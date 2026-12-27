"""Disposable fixture for browser-reading.js and browser-proposals.js, no network."""

from pathlib import Path
from tempfile import TemporaryDirectory

from app.main import create


class ReadingFixture:
    live = True  # Show the real review interface with a fake transport.

    def enabled(self, kind):
        return kind == "translate"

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
        assert path == "/translate" and kind == "translate"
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
