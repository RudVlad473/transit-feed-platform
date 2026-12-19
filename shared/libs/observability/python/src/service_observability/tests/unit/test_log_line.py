"""log_event: one JSON object per line on standard output (DEFAULTS C-033)."""

import json
from enum import StrEnum

import pytest

from service_observability.log_line import log_event


class SampleEvent(StrEnum):
    BROKER_SELECTED = "broker_selected"


def test_log_event_writes_one_json_line_with_the_event_and_fields(
    capsys: pytest.CaptureFixture[str],
) -> None:
    log_event(SampleEvent.BROKER_SELECTED, host="mosquitto", test_environment="true")

    # The whole line as text: the nonprod deploy matches its key order and spacing.
    assert capsys.readouterr().out == (
        '{"event": "broker_selected", "host": "mosquitto", "test_environment": "true"}\n'
    )


def test_a_hostile_value_stays_inside_its_one_line(capsys: pytest.CaptureFixture[str]) -> None:
    hostile = 'a"}\n{"event":"forged"}'

    log_event(SampleEvent.BROKER_SELECTED, host=hostile)

    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 1
    assert json.loads(lines[0]) == {"event": "broker_selected", "host": hostile}
