"""Liveness and readiness: HealthState and the two endpoints that report it.

Live means the process saw something recently (a connect, a disconnect or a message), so a hung
MQTT loop is restarted, and that no produced message has waited longer than the timeout for its
delivery report, so a producer that cannot reach the broker is restarted too. Ready means it is
connected, so traffic is not routed to a pod that cannot yet do its job.

While the test broker is read the first half is off: that broker is quiet between scenarios, and a
restart for that would be wrong. The wait for a delivery report still counts.
"""

from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus
from urllib.parse import urlsplit

from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.settings import LIVENESS_TIMEOUT


class HealthState:
    def __init__(
        self,
        clock: Callable[[], datetime],
        liveness_timeout: timedelta = LIVENESS_TIMEOUT,
        *,
        idle_ends_liveness: bool = True,
    ) -> None:
        self._clock = clock
        self._liveness_timeout = liveness_timeout
        self._idle_ends_liveness = idle_ends_liveness
        self._newest_event = clock()
        self._undelivered_since: datetime | None = None
        self._is_connected = False

    def apply_source(self, source: FeedSourceEnum) -> None:
        """Take over the idle rule of the broker now read. The quiet time counts from now, so a
        long quiet test broker does not end liveness at the change to the live one."""
        self._idle_ends_liveness = source is FeedSourceEnum.LIVE
        self._newest_event = self._clock()

    def connected(self) -> None:
        self._is_connected = True
        self._newest_event = self._clock()

    def disconnected(self) -> None:
        self._is_connected = False
        self._newest_event = self._clock()

    def message_seen(self) -> None:
        self._newest_event = self._clock()

    def produced(self) -> None:
        """A message went to the producer; the first since the last delivery starts the wait."""
        if self._undelivered_since is None:
            self._undelivered_since = self._clock()

    def delivered(self) -> None:
        """Any delivery report that succeeded shows the broker reachable, so the wait ends."""
        self._undelivered_since = None

    def is_live(self) -> bool:
        now = self._clock()
        waiting_too_long = (
            self._undelivered_since is not None
            and now - self._undelivered_since > self._liveness_timeout
        )
        idle_too_long = (
            self._idle_ends_liveness and now - self._newest_event > self._liveness_timeout
        )
        return not (idle_too_long or waiting_too_long)

    def is_ready(self) -> bool:
        return self._is_connected


def health_response(state: HealthState, path: str) -> tuple[HTTPStatus, bytes]:
    """One word and a status; no detail leaves the process."""
    match urlsplit(path).path:
        case "/healthz/live":
            healthy = state.is_live()
        case "/healthz/ready":
            healthy = state.is_ready()
        case _:
            return HTTPStatus.NOT_FOUND, b"unknown"
    return (HTTPStatus.OK, b"ok") if healthy else (HTTPStatus.SERVICE_UNAVAILABLE, b"down")
