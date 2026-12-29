"""Strict checks shared by the two independent, offline-only Render images."""

import re

from app.domain import require

HOST = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com")


def guard(env, *, desk=False):
    require(env.get("RENDER") == "true" and env.get("RENDER_SERVICE_TYPE") == "web")
    require(env.get("MUDICHACHU_MODE") == "offline")
    allowed = {"MUDICHACHU_MODE"}
    if desk:
        require(env.get("MUDICHACHU_DB") == "/data/tasks.sqlite3")
        allowed.add("MUDICHACHU_DB")
    else:
        require("DESK_WINDOW" not in env)
    require("DATABASE_URL" not in env)
    require(
        not any(
            k.startswith(("SARVAM_", "GRANT_", "MUDICHACHU_")) and k not in allowed
            for k in env
        )
    )
    host = env.get("RENDER_EXTERNAL_HOSTNAME", "")
    require(HOST.fullmatch(host))
    require(env.get("RENDER_EXTERNAL_URL") == "https://" + host)
    return host


def port(env):
    value = env.get("PORT", "" if "RENDER" in env else "8000")
    require(re.fullmatch(r"[1-9][0-9]{3,4}", value))
    number = int(value)
    require(1024 <= number <= 65535 and number not in (18012, 18013, 19099))
    return number


def serve(app, number, *, connections=12):
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=number,
        workers=1,
        access_log=False,
        log_level="warning",
        server_header=False,
        proxy_headers=False,
        ws="none",
        limit_concurrency=connections,
        timeout_keep_alive=4,
        timeout_graceful_shutdown=4,
        h11_max_incomplete_event_size=16384,
    )
