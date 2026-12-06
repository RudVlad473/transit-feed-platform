"""Liveness and readiness: HealthState and the answers the two endpoints give."""

from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus

from refinement_processor.settings import LIVENESS_TIMEOUT


class HealthState:
    def __init__(
        self,
        clock: Callable[[], datetime],
        liveness_timeout: timedelta = LIVENESS_TIMEOUT,
    ) -> None:
        self._clock = clock
        self._liveness_timeout = liveness_timeout

    def progressed(self) -> None:
        pass

    def idled(self) -> None:
        pass

    def query_stopped(self) -> None:
        pass

    def is_ready(self) -> bool:
        return False

    def is_live(self) -> bool:
        return True


def health_response(state: HealthState, path: str) -> tuple[HTTPStatus, bytes]:
    return HTTPStatus.NOT_FOUND, b"unknown"
