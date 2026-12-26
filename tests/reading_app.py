"""Disposable fixture for browser-reading.js. It cannot make network requests."""

from pathlib import Path
from tempfile import TemporaryDirectory

from app.main import create


class ReadingFixture:
    live = True  # Show the real review interface with a fake transport.

    def enabled(self, kind):
        return kind == "translate"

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
