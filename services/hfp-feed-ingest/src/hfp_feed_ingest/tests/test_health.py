"""HealthState and the two endpoint answers: ready needs a connection and a producer, live needs
a recent event. The clock is injected, so no test waits."""

from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from hfp_feed_ingest.health import HealthState, health_response

START = datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC)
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
    assert not state.is_ready()


def test_connected_without_a_producer_is_not_ready(state: HealthState) -> None:
    state.connected()

    assert not state.is_ready()


def test_a_producer_without_a_connection_is_not_ready(state: HealthState) -> None:
    state.producer_ready()

    assert not state.is_ready()


def test_connected_with_a_producer_is_ready(state: HealthState) -> None:
    state.producer_ready()
    state.connected()

    assert state.is_ready()


def test_a_disconnect_makes_it_not_ready_again(state: HealthState) -> None:
    state.producer_ready()
    state.connected()
    state.disconnected()

    assert not state.is_ready()


def test_a_reconnect_makes_it_ready_again(state: HealthState) -> None:
    state.producer_ready()
    state.connected()
    state.disconnected()
    state.connected()

    assert state.is_ready()


def test_a_new_state_is_live(state: HealthState) -> None:
    assert state.is_live()


def test_live_at_exactly_the_timeout(state: HealthState, clock: SteppedClock) -> None:
    clock.advance(TIMEOUT)

    assert state.is_live()


def test_not_live_one_microsecond_past_the_timeout(state: HealthState, clock: SteppedClock) -> None:
    clock.advance(TIMEOUT + timedelta(microseconds=1))

    assert not state.is_live()


@pytest.mark.parametrize("event", ["connected", "disconnected", "message_seen"])
def test_each_event_renews_liveness(state: HealthState, clock: SteppedClock, event: str) -> None:
    clock.advance(TIMEOUT + timedelta(seconds=1))
    assert not state.is_live()

    getattr(state, event)()

    assert state.is_live()


def test_liveness_expires_again_after_the_last_event(
    state: HealthState, clock: SteppedClock
) -> None:
    clock.advance(timedelta(seconds=100))
    state.message_seen()
    clock.advance(timedelta(seconds=100))
    assert state.is_live()

    clock.advance(timedelta(seconds=21))

    assert not state.is_live()


def test_liveness_does_not_need_a_connection_or_a_producer(
    state: HealthState, clock: SteppedClock
) -> None:
    clock.advance(timedelta(seconds=60))

    assert state.is_live()
    assert not state.is_ready()


def test_a_shorter_timeout_is_honoured(clock: SteppedClock) -> None:
    state = HealthState(clock, liveness_timeout=timedelta(seconds=10))
    clock.advance(timedelta(seconds=11))

    assert not state.is_live()


def test_a_produced_message_that_is_never_delivered_ends_liveness_while_the_feed_flows(
    state: HealthState, clock: SteppedClock
) -> None:
    state.produced()
    for _ in range(13):
        clock.advance(timedelta(seconds=10))
        state.message_seen()

    assert not state.is_live()


def test_a_message_undelivered_for_exactly_the_timeout_is_still_live(
    state: HealthState, clock: SteppedClock
) -> None:
    state.produced()
    clock.advance(TIMEOUT)
    state.message_seen()

    assert state.is_live()


def test_a_delivery_report_ends_the_wait_for_delivery(
    state: HealthState, clock: SteppedClock
) -> None:
    state.produced()
    clock.advance(timedelta(seconds=100))
    state.delivered()
    state.produced()
    clock.advance(timedelta(seconds=100))
    state.message_seen()

    assert state.is_live()


def test_only_the_first_undelivered_message_starts_the_wait(
    state: HealthState, clock: SteppedClock
) -> None:
    state.produced()
    clock.advance(timedelta(seconds=100))
    state.produced()
    clock.advance(timedelta(seconds=21))
    state.message_seen()

    assert not state.is_live()


def test_a_quiet_feed_past_the_timeout_is_live_when_idleness_does_not_end_liveness(
    clock: SteppedClock,
) -> None:
    state = HealthState(clock, idle_ends_liveness=False)

    clock.advance(TIMEOUT + timedelta(microseconds=1))

    assert state.is_live()


def test_an_undelivered_message_past_the_timeout_ends_liveness_when_idleness_does_not(
    clock: SteppedClock,
) -> None:
    state = HealthState(clock, idle_ends_liveness=False)
    state.produced()

    clock.advance(TIMEOUT + timedelta(microseconds=1))

    assert not state.is_live()


def test_live_endpoint_answers_200_ok_when_live(state: HealthState) -> None:
    assert health_response(state, "/healthz/live") == (HTTPStatus.OK, b"ok")


def test_live_endpoint_answers_503_when_not_live(state: HealthState, clock: SteppedClock) -> None:
    clock.advance(TIMEOUT + timedelta(seconds=1))

    assert health_response(state, "/healthz/live") == (HTTPStatus.SERVICE_UNAVAILABLE, b"down")


def test_ready_endpoint_answers_503_until_ready_then_200(state: HealthState) -> None:
    assert health_response(state, "/healthz/ready") == (HTTPStatus.SERVICE_UNAVAILABLE, b"down")

    state.producer_ready()
    state.connected()

    assert health_response(state, "/healthz/ready") == (HTTPStatus.OK, b"ok")


@pytest.mark.parametrize("path", ["/", "/healthz", "/healthz/", "/healthz/live/x", "/metrics"])
def test_any_other_path_answers_404(state: HealthState, path: str) -> None:
    assert health_response(state, path) == (HTTPStatus.NOT_FOUND, b"unknown")


def test_a_query_string_does_not_change_the_answer(state: HealthState) -> None:
    assert health_response(state, "/healthz/live?verbose=1") == (HTTPStatus.OK, b"ok")
