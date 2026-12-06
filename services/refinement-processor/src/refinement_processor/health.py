"""Liveness and readiness: HealthState and the answers the two endpoints give.

Live means the query was heard from recently: its last progress or idle event is at most the
timeout old, and it has not stopped, so a query that hangs is restarted. Ready means it has
reported once, so traffic and the startup probe wait for a query that is really running.

Neither needs data. Spark reports an idle event while the topic is quiet, so a quiet feed or test
mode is not a reason to restart the pod.
"""

from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus
from urllib.parse import urlsplit

from refinement_processor.settings import LIVENESS_TIMEOUT


class HealthState:
    def __init__(
        self,
        clock: Callable[[], datetime],
        liveness_timeout: timedelta = LIVENESS_TIMEOUT,
    ) -> None:
        self._clock = clock
        self._liveness_timeout = liveness_timeout
        self._newest_event = clock()
        self._has_reported = False
        self._query_stopped = False

    def progressed(self) -> None:
        self._heard_from_query()

    def idled(self) -> None:
        self._heard_from_query()

    def query_stopped(self) -> None:
        self._query_stopped = True

    def is_ready(self) -> bool:
        return self._has_reported and not self._query_stopped

    def is_live(self) -> bool:
        return not self._query_stopped and self._clock() - self._newest_event <= (
            self._liveness_timeout
        )

    def _heard_from_query(self) -> None:
        self._has_reported = True
        self._newest_event = self._clock()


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
