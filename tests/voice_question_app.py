"""Disposable voice routing browser fixture. No keys, provider client or network."""

import os
from pathlib import Path
from tempfile import gettempdir

from app import provider
from app.main import create

path = Path(os.environ["MUDICHACHU_DB"]).resolve()
if (
    path.parent.parent != Path(gettempdir()).resolve()
    or os.environ["MUDICHACHU_MODE"] != "offline"
):
    raise ValueError("Use the disposable browser harness")


class FakeAgent:
    used = False

    def enabled(self, handle):
        return handle == "student07" and not self.used

    def offer(self, handle):
        return {"index": 0, "version": 1} if self.enabled(handle) else None

    async def ask(self, handle, digest, raw, current):
        current()
        provider.wav(raw)
        if not self.enabled(handle) or len(raw) != 16044 or any(raw[44:]):
            raise ValueError("Expected the synthetic clip")
        self.used = True
        return {"transcript": "Would I waste the bus fare?", "topic": "VISIT"}


app = create(task_path=path, accounts=True, voice_provider=FakeAgent())
