"""Application interface for an operator-driven pilot. No requests on import."""

from contextlib import contextmanager

from fastapi.testclient import TestClient

from app.main import ORIGIN, create


@contextmanager
def session(provider):
    # HTTPX keeps connections on the loop that opened them. TestClient must
    # keep one portal alive across all application requests in this workflow.
    with TestClient(
        create(provider),
        base_url=ORIGIN,
        headers={"origin": ORIGIN},
        raise_server_exceptions=False,
    ) as client:
        yield client
