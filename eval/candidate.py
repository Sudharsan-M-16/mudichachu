"""Offline preparation only. No provider, network calls or application overrides."""

from app.domain import Draft, Extraction, Patch


def candidate(task):
    schema = {"extract": Extraction, "draft": Draft, "correct": Patch}[
        task
    ].model_json_schema()
    return {
        "model": "sarvam-105b",
        "stream": False,
        "temperature": 0.1,
        "max_tokens": 2048 if task == "correct" else 4096,
        "reasoning_effort": None,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": task, "strict": True, "schema": schema},
        },
    }


if __name__ == "__main__":
    import json

    for operation in ("extract", "draft", "correct"):
        config = candidate(operation)
        print(
            operation,
            len(json.dumps(config).encode()),
            "configuration bytes without messages",
        )
