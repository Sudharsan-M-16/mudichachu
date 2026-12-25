"""For browser-voice.js only. Simulated HTTP, no credential, audio is silence."""

import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx
from test_chain import caption, completion, proposal, recipe
from test_provider import audio

from app.fixtures import example
from app.main import create
from app.provider import Sarvam

work = TemporaryDirectory()
path = Path(work.name) / "calls.json"
path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')


def respond(req):
    if req.url.path == "/speech-to-text":
        first = json.loads(path.read_text())["stt"] % 2
        data = {
            "transcript": example
            if first
            else (
                "Deadline January 37 please"
                if json.loads(path.read_text())["stt"] == 6
                else "Internship deadline-ஐ January 17-க்கு மாத்துங்க."
            )
        }
    elif req.url.path == "/text-to-speech":
        assert "17 January 2027" in json.loads(req.content)["text"]
        data = {"audios": [base64.b64encode(audio()).decode()]}
    else:
        packet = json.loads(json.loads(req.content)["messages"][1]["content"])
        if "clarification_count" in packet:
            result = proposal()
            for item in result["facts"] + result["points"]:
                item["source_id"] = packet["sources"][0]["id"]
        elif "slots" in packet:
            result = {} if json.loads(path.read_text())["stt"] == 5 else recipe
        elif "required_lines" in packet:
            result = caption
        else:
            raise AssertionError("Unexpected inference")
        data = completion(result)
    return httpx.Response(200, json=data)


app = create(Sarvam("dummy", path, httpx.MockTransport(respond)))
