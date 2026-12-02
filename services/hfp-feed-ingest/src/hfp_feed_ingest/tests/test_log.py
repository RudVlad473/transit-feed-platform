"""log_event: one JSON object per line on standard output (DEFAULTS C-033)."""

import json

import pytest

from hfp_feed_ingest.log import log_event
from hfp_feed_ingest.models import LogEvent


def test_log_event_writes_one_json_line_with_the_event_and_fields(
    capsys: pytest.CaptureFixture[str],
) -> None:
    log_event(LogEvent.PARSE_FAILURE, reason="invalid_payload", topic="/hfp/v2/x")

    output = capsys.readouterr().out
    assert output.endswith("\n")
    assert json.loads(output) == {
        "event": "parse_failure",
        "reason": "invalid_payload",
        "topic": "/hfp/v2/x",
    }


def test_a_hostile_value_stays_inside_its_one_line(capsys: pytest.CaptureFixture[str]) -> None:
    hostile = 'a"}\n{"event":"forged"}'

    log_event(LogEvent.PARSE_FAILURE, topic=hostile)

    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 1
    assert json.loads(lines[0]) == {"event": "parse_failure", "topic": hostile}
