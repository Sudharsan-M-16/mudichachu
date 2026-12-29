"""One process. The cookie is an opaque lookup key, never a client-supplied ID."""

import secrets
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

TTL = 1800


@dataclass
class Visitor:
    state: dict
    expires: float
    busy: bool = False
    account: object | None = None


class Visitors:
    def __init__(self, clock, initial, persistent=None):
        self.clock, self.initial = clock, initial
        self.sessions = {}
        self.rates = {}
        self.persistent = persistent

    def expire(self):
        now = self.clock()
        self.sessions = {k: v for k, v in self.sessions.items() if v.expires > now}
        self.rates = {k: v for k, v in self.rates.items() if v[0] > now}

    def limited(self, ip, *, limit=90):
        self.expire()
        if self.persistent is not None:
            return self.persistent.limited(ip, limit=limit)
        if ip not in self.rates and len(self.rates) >= 2048:
            return True
        end, count = self.rates.get(ip, (self.clock() + 60, 0))
        self.rates[ip] = (end, count + 1)
        return count >= limit

    def find(self, key, issue):
        self.expire()
        if key in self.sessions:
            return self.sessions[key], None
        if not issue or len(self.sessions) >= 128:
            return None, None
        key = secrets.token_urlsafe(32)
        visitor = Visitor(self.initial(), self.clock() + TTL)
        self.sessions[key] = visitor
        return visitor, key


class SessionEnded(Exception):
    """The grant in force when the request arrived no longer applies."""


# Each request gets its own check. Never put the active user on the shared provider.
_authorize = ContextVar("request_authority", default=None)


@contextmanager
def authority(check):
    token = _authorize.set(check)
    try:
        yield
    finally:
        _authorize.reset(token)


def require_current():
    """Return the server-checked account in this request, or None outside one."""
    check = _authorize.get()
    if check is not None:
        return check()
    return None
