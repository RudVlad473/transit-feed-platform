"""The reader's first scan and refresh loop."""

import json
from threading import Event

import pytest

from refinement_processor.history_reader import attach_and_scan, keep_refreshing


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


class Attach:
    def __init__(self, number: int) -> None:
        self.number = number
        self.closed = False

    def close(self) -> None:
        self.closed = True


class SchemaMadeLate:
    """Hands out attaches numbered from 1; the first was made too early ever to be scanned."""

    def __init__(self) -> None:
        self.made: list[Attach] = []

    def attach(self) -> Attach:
        self.made.append(Attach(len(self.made) + 1))
        return self.made[-1]

    def scan(self, lake: Attach) -> None:
        if lake.number == 1:
            raise OSError("no history schema")


def test_a_first_scan_that_failed_is_tried_again_on_a_new_attach() -> None:
    lakes = SchemaMadeLate()

    lake = attach_and_scan(lakes.attach, lakes.scan, seconds=0)

    assert (lake.number, [made.closed for made in lakes.made]) == (2, [True, False])


class RefusingOnce:
    """Raises `refusal` at the first attach and hands out an attach at the second."""

    def __init__(self, refusal: Exception) -> None:
        self._refusals = [refusal]

    def attach(self) -> Attach:
        if self._refusals:
            raise self._refusals.pop()
        return Attach(2)


def test_an_attach_that_failed_is_logged_and_tried_again(
    capsys: pytest.CaptureFixture[str],
) -> None:
    store = RefusingOnce(OSError("the store did not answer"))

    lake = attach_and_scan(store.attach, lambda _: None, seconds=0)

    assert lake.number == 2
    assert json.loads(capsys.readouterr().out) == {
        "event": "history_refresh_failed",
        "error": "the store did not answer",
    }


def test_an_attach_that_lacks_a_setting_is_not_tried_again() -> None:
    settings = RefusingOnce(ValueError("CATALOG_URI must be set"))

    with pytest.raises(ValueError, match="CATALOG_URI must be set"):
        attach_and_scan(settings.attach, lambda _: None, seconds=0)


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
