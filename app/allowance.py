"""Opt-in ceiling for a named account pilot. No web provisioning or default grant.

One pool is bound to a single service with a known upper cost per request.
It can narrow an operator ledger, never replace it or authorize a deployment.
"""

import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path

from . import accounts, postgres
from .domain import require
from .provider import Unavailable
from .visitors import require_current

# Only single-request operations with an existing bounded input contract.
_ROLES = {
    "search": "student",
    "translate": "student",
    "prism": "student",
    "dictate": "staff",
}


@dataclass(frozen=True)
class Allowance:
    path: Path
    name: str

    def provision(
        self,
        *,
        unit,
        kind,
        participants,
        expires,
        per_person,
        units_per_attempt,
        ceiling,
    ):
        """Operator-only. Costs are positive integer subunits of the same currency."""
        require(accounts.SLUG.fullmatch(self.name) and accounts.SLUG.fullmatch(unit))
        require(
            kind in _ROLES and type(expires) is int and time.time() < expires < 2**53
        )
        require(
            all(
                type(n) is int and 0 < n <= 2**31 - 1
                for n in (per_person, units_per_attempt, ceiling)
            )
        )
        require(units_per_attempt <= ceiling)
        require(type(participants) is list and 0 < len(participants) <= 128)
        require(
            all(
                type(handle) is str and accounts.SLUG.fullmatch(handle)
                for handle in participants
            )
        )
        require(len(set(participants)) == len(participants))
        with accounts.database(self.path, write=True) as db:
            members = []
            for handle in participants:
                row = db.execute(
                    """SELECT owner,generation FROM accounts
                        WHERE handle=? AND role=? AND unit=? AND expires>=? AND credential IS NOT NULL""",
                    (handle, _ROLES[kind], unit, expires),
                ).fetchone()
                require(row is not None)
                members.append((self.name, *row))
            if not isinstance(db, postgres.Transaction):
                self._sqlite_tables(db)
            db.execute(
                "INSERT INTO pilot_pools(name,unit,kind,expires,per_person,price,ceiling) VALUES(?,?,?,?,?,?,?)",
                (
                    self.name,
                    unit,
                    kind,
                    expires,
                    per_person,
                    units_per_attempt,
                    ceiling,
                ),
            )
            db.executemany(
                "INSERT INTO pilot_members(pool,owner,generation) VALUES(?,?,?)",
                members,
            )

    @staticmethod
    def _sqlite_tables(db):
        db.execute("""CREATE TABLE IF NOT EXISTS pilot_pools(
                name TEXT PRIMARY KEY, unit TEXT NOT NULL, kind TEXT NOT NULL,
                expires INTEGER NOT NULL, per_person INTEGER NOT NULL CHECK(per_person>0),
                price INTEGER NOT NULL CHECK(price>0), ceiling INTEGER NOT NULL CHECK(ceiling>=price),
                closed INTEGER NOT NULL DEFAULT 0 CHECK(closed IN (0,1))) STRICT""")
        db.execute("""CREATE TABLE IF NOT EXISTS pilot_members(
                pool TEXT NOT NULL, owner TEXT NOT NULL, generation INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
                revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
                PRIMARY KEY(pool,owner)) STRICT""")

    def revoke(self, handle):
        """Leave the participant's desk and earlier reservations intact."""
        with accounts.database(self.path, write=True) as db:
            require(
                db.execute(
                    """UPDATE pilot_members SET revoked=1 WHERE pool=? AND
                       owner=(SELECT owner FROM accounts WHERE handle=?)""",
                    (self.name, handle),
                ).rowcount
                == 1
            )

    def close(self):
        with accounts.database(self.path, write=True) as db:
            require(
                db.execute(
                    "UPDATE pilot_pools SET closed=1 WHERE name=?", (self.name,)
                ).rowcount
                == 1
            )

    def summary(self):
        """Local aggregate reservations. Actual charges require separate reconciliation."""
        with accounts.database(self.path) as db:
            row = db.execute(
                """SELECT sum(m.attempts),p.price,p.ceiling,p.closed FROM pilot_pools p
                JOIN pilot_members m ON m.pool=p.name WHERE p.name=? GROUP BY p.name""",
                (self.name,),
            ).fetchone()
            require(row is not None)
            calls, price, ceiling, closed = row
            # PostgreSQL sums bigint into numeric. Keep the report JSON-safe.
            calls = int(calls)
            return {
                "attempts": calls,
                "reserved": calls * price,
                "ceiling": ceiling,
                "closed": bool(closed),
            }

    def _check(self, kind, *, spend):
        actor = require_current()
        if not isinstance(actor, accounts.Account) or actor.role != _ROLES.get(kind):
            return False
        # BEGIN IMMEDIATE serializes the limit check and single increment with
        # rotations, revocations and all other participants on this volume.
        try:
            with accounts.database(self.path, write=spend, actor=actor) as db:
                if not actor.active(db):
                    return False
                allowed = db.execute(
                    """SELECT 1 FROM pilot_pools p JOIN pilot_members m ON m.pool=p.name
                   WHERE p.name=? AND p.unit=? AND p.kind=? AND p.closed=0 AND p.expires>?
                     AND m.owner=? AND m.generation=? AND m.revoked=0 AND m.attempts<p.per_person
                     AND (SELECT sum(attempts) FROM pilot_members WHERE pool=p.name)<p.ceiling/p.price""",
                    (
                        self.name,
                        actor.unit,
                        kind,
                        time.time(),
                        actor.owner,
                        actor.generation,
                    ),
                ).fetchone()
                if not allowed:
                    return False
                if spend:
                    count = db.execute(
                        "UPDATE pilot_members SET attempts=attempts+1 WHERE pool=? AND owner=?",
                        (self.name, actor.owner),
                    ).rowcount
                    if count != 1:
                        raise sqlite3.DatabaseError("Reservation unavailable")
            return True
        except (sqlite3.Error, OSError):
            return False

    def enabled(self, kind):
        return self._check(kind, spend=False)

    def reserve(self, kind):
        if not self._check(kind, spend=True):
            raise Unavailable("No account allowance. Use local review.")
