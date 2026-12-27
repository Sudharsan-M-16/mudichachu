"""Run explicitly with the voice-agent extra. Ephemeral loopback, no provider."""

import asyncio
import json

import pytest
from websockets.asyncio.server import serve

from app.voice_agent import _socket, exchange


def test_local_transport_one_connection_and_no_redirect():
    async def run():
        visits = []

        async def preflight(connection, request):
            visits.append(request.path)
            if request.path == "/redirect":
                response = connection.respond(302, "stop")
                response.headers["Location"] = "/forbidden"
                return response
            return None

        async def reply(socket):
            async def send(kind, **fields):
                await socket.send(
                    json.dumps({"type": kind, "origin": "server", **fields})
                )

            assert (
                json.loads(await socket.recv())["type"]
                == "client.action.interaction_start"
            )
            await send(
                "server.action.interaction_connected",
                reference_id="r",
                interaction_id="i",
            )
            assert json.loads(await socket.recv())["type"] == "client.media.audio"
            await send(
                "server.event.transcription",
                role="user",
                content="Could I make the trip?",
            )
            await send("server.event.transcription", role="bot", content="VISIT")
            assert (
                json.loads(await socket.recv())["type"]
                == "client.action.interaction_end"
            )

        async with (
            asyncio.timeout(5),
            serve(reply, "127.0.0.1", 0, process_request=preflight) as server,
        ):
            target = "ws://127.0.0.1:" + str(server.sockets[0].getsockname()[1])
            # Bypass only the mandatory real destination check to exercise the client locally.
            async with _socket(target + "/route") as socket:
                result = await exchange(socket, "r", bytes(16000), lambda: None)
                assert result == {
                    "transcript": "Could I make the trip?",
                    "topic": "VISIT",
                }
            with pytest.raises(ValueError, match="Connection ended"):
                async with _socket(target + "/redirect"):
                    pytest.fail("followed redirect")
            assert visits == ["/route", "/redirect"]

    asyncio.run(run())
