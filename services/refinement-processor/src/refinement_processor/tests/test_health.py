"""HealthState and the answers of the two health endpoints. The clock is injected, so no test waits.

The processor is live while its query is heard from, with progress or idle events, and never
needs data: a quiet topic is not a reason to restart it.
"""

from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from refinement_processor.health import HealthState, health_response

START = datetime(2026, 12, 6, 12, 0, 0, tzinfo=UTC)
TIMEOUT = timedelta(seconds=120)


class SteppedClock:
    def __init__(self) -> None:
        self.now = START

    def __call__(self) -> datetime:
        return self.now

    def advance(self, by: timedelta) -> None:
        self.now += by


@pytest.fixture
def clock() -> SteppedClock:
    return SteppedClock()


@pytest.fixture
def state(clock: SteppedClock) -> HealthState:
    return HealthState(clock)


def test_a_new_state_is_not_ready(state: HealthState) -> None:
    ready = state.is_ready()

    assert not ready


def test_it_is_ready_after_the_first_progress(state: HealthState) -> None:
    state.progressed()

    assert state.is_ready()


def test_it_is_ready_after_an_idle_event_when_no_data_has_arrived(state: HealthState) -> None:
    state.idled()

    assert state.is_ready()


def test_a_stopped_query_is_neither_ready_nor_live(state: HealthState) -> None:
    state.progressed()

    state.query_stopped()

    assert not state.is_ready()
    assert not state.is_live()


def test_a_later_progress_does_not_revive_a_stopped_query(state: HealthState) -> None:
    state.query_stopped()

    state.progressed()

    assert not state.is_ready()
    assert not state.is_live()


def test_a_new_state_is_live(state: HealthState) -> None:
    live = state.is_live()

    assert live


def test_live_at_exactly_the_timeout_after_the_last_event(
    state: HealthState, clock: SteppedClock
) -> None:
    state.progressed()
    clock.advance(TIMEOUT)

    live = state.is_live()

    assert live


def test_not_live_one_millisecond_past_the_timeout(state: HealthState, clock: SteppedClock) -> None:
    state.progressed()
    clock.advance(TIMEOUT + timedelta(milliseconds=1))

    live = state.is_live()

    assert not live


@pytest.mark.parametrize("event", ["progressed", "idled"])
def test_each_event_renews_liveness(state: HealthState, clock: SteppedClock, event: str) -> None:
    clock.advance(TIMEOUT + timedelta(seconds=1))
    assert not state.is_live()

    getattr(state, event)()

    assert state.is_live()


@pytest.mark.parametrize(("since_the_event", "expected"), [(100, True), (121, False)])
def test_liveness_is_counted_from_the_last_event_and_not_from_the_start(
    state: HealthState, clock: SteppedClock, since_the_event: int, expected: bool
) -> None:
    clock.advance(timedelta(seconds=100))
    state.progressed()
    clock.advance(timedelta(seconds=since_the_event))

    live = state.is_live()

    assert live is expected


def test_a_shorter_timeout_is_honoured(clock: SteppedClock) -> None:
    state = HealthState(clock, liveness_timeout=timedelta(seconds=10))
    clock.advance(timedelta(seconds=11))

    live = state.is_live()

    assert not live


def test_live_endpoint_answers_200_ok_when_live(state: HealthState) -> None:
    response = health_response(state, "/healthz/live")

    assert response == (HTTPStatus.OK, b"ok")


def test_live_endpoint_answers_503_when_not_live(state: HealthState, clock: SteppedClock) -> None:
    clock.advance(TIMEOUT + timedelta(seconds=1))

    response = health_response(state, "/healthz/live")

    assert response == (HTTPStatus.SERVICE_UNAVAILABLE, b"down")


def test_ready_endpoint_answers_503_before_the_query_reports(state: HealthState) -> None:
    response = health_response(state, "/healthz/ready")

    assert response == (HTTPStatus.SERVICE_UNAVAILABLE, b"down")


def test_ready_endpoint_answers_200_after_the_query_reports(state: HealthState) -> None:
    state.progressed()

    response = health_response(state, "/healthz/ready")

    assert response == (HTTPStatus.OK, b"ok")


@pytest.mark.parametrize("path", ["/", "/healthz", "/healthz/", "/healthz/live/x"])
def test_any_other_path_answers_404(state: HealthState, path: str) -> None:
    response = health_response(state, path)

    assert response == (HTTPStatus.NOT_FOUND, b"unknown")


def test_a_query_string_does_not_change_the_answer(state: HealthState) -> None:
    response = health_response(state, "/healthz/live?verbose=1")

    assert response == (HTTPStatus.OK, b"ok")
