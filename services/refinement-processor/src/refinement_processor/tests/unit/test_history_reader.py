"""The reader's refresh loop."""

import json
from threading import Event

import pytest

from refinement_processor.history_reader import keep_refreshing


class FailingOnceRefresh:
    """Fails its first call and ends the loop on its second."""

    def __init__(self, stop: Event) -> None:
        self._stop = stop
        self.calls = 0

    def __call__(self) -> None:
        self.calls += 1
        if self.calls == 1:
            raise OSError("the store did not answer")
        self._stop.set()


def test_a_refresh_that_failed_is_logged_and_tried_again(
    capsys: pytest.CaptureFixture[str],
) -> None:
    stop = Event()
    refresh = FailingOnceRefresh(stop)

    keep_refreshing(refresh, stop, seconds=0)

    assert refresh.calls == 2
    assert json.loads(capsys.readouterr().out) == {
        "event": "history_refresh_failed",
        "error": "the store did not answer",
    }
