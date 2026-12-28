"""Local operator interface. No account or connector credential in argv or stdout."""

import argparse
import getpass
import json
import os
import stat
from pathlib import Path

from app import accounts, handover, office_mcp
from app.domain import require


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("serve", "issue", "revoke"))
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--token-file", type=Path)
    parser.add_argument("--cert", type=Path)
    parser.add_argument("--key", type=Path)
    args = parser.parse_args()
    if args.action == "serve":
        import uvicorn

        require(args.key and args.cert and accounts.ready(args.db))
        uvicorn.run(
            office_mcp.application(args.db),
            host="127.0.0.1",
            port=9467,
            access_log=False,
            proxy_headers=False,
            limit_concurrency=12,
            timeout_keep_alive=4,
            ssl_certfile=str(args.cert),
            ssl_keyfile=str(args.key),
        )
        return
    target = args.token_file
    require(target and target.parent.stat().st_mode & 0o077 == 0)
    if args.action == "revoke":
        require(
            stat.S_ISREG(target.lstat().st_mode) and target.stat().st_mode & 0o077 == 0
        )
        office_mcp.revoke(args.db, target.read_text().strip())
        print("Revoked. Remove the obsolete token file.")
        return
    actor = accounts.lookup(
        args.db, getpass.getpass("Local staff key (fictional office only): ")
    )
    require(actor and actor.role == "staff")
    tickets = accounts.office_action(args.db, actor, accounts.OfficeCommand(op="list"))[
        "tickets"
    ]
    for i, t in enumerate(tickets, 1):
        print(i, t["status"], t["deadline"] or "no deadline", "revision", t["version"])
    ids = [
        int(s)
        for s in input(
            "Select 1–12 fictional rows by number, separated by spaces: "
        ).split()
    ]
    require(
        len(ids) == len(set(ids))
        and 1 <= len(ids) <= 12
        and all(1 <= i <= len(tickets) for i in ids)
    )
    rows = [tickets[i - 1] for i in ids]
    print(json.dumps(handover.report(rows), indent=2))
    require(
        input("Type FICTIONAL to grant this read-only view for 15 minutes: ")
        == "FICTIONAL"
    )
    with open(
        target, "x", opener=lambda path, flags: os.open(path, flags, 0o600)
    ) as out:
        token = office_mcp.issue(
            args.db, actor, {t["id"]: t["version"] for t in rows}, reviewed=rows
        )
        out.write(token)
    print("Credential written privately. Revoke after use.")


if __name__ == "__main__":
    main()
