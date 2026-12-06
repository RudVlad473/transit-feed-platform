"""log_event: one JSON object per line on standard output (DEFAULTS C-033)."""

import json

import pytest

from refinement_processor.log import LogEvent, log_event


def test_log_event_writes_one_json_line_with_the_event_and_fields(
    capsys: pytest.CaptureFixture[str],
) -> None:
    log_event(LogEvent.QUERY_TERMINATED, reason="failed")

    output = capsys.readouterr().out
    assert output.endswith("\n")
    assert json.loads(output) == {"event": "query_terminated", "reason": "failed"}


def test_a_hostile_value_stays_inside_its_one_line(capsys: pytest.CaptureFixture[str]) -> None:
    hostile = 'a"}\n{"event":"forged"}'

    log_event(LogEvent.QUERY_TERMINATED, error=hostile)

    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 1
    assert json.loads(lines[0]) == {"event": "query_terminated", "error": hostile}
