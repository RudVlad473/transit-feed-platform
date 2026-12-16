"""The log lines of a captured standard output, parsed."""

import json


def log_lines(captured: str) -> list[dict[str, str]]:
    return [json.loads(line) for line in captured.splitlines()]
