"""Liveness and readiness: HealthState, which the two health endpoints report.

Live means the query was heard from recently: its last progress or idle event is at most the
timeout old, and it has not stopped, so a query that hangs is restarted. Ready means it has
reported once, so traffic and the startup probe wait for a query that is really running.

Neither needs data. Spark reports an idle event while the topic is quiet, so a quiet feed or test
mode is not a reason to restart the pod.
"""

from collections.abc import Callable
from datetime import datetime, timedelta

from refinement_processor.settings import LIVENESS_TIMEOUT


class ReaderHealthState:
    """The history reader's probes: ready once the lake is attached and first scanned.

    Live as long as the health server answers: the reader has no query to fall silent, and a
    failed server ends its process. So a first scan of any length keeps the pod alive, not ready.
    """

    def __init__(self) -> None:
        self._history_scanned = False

    def history_scanned(self) -> None:
        self._history_scanned = True

    def is_ready(self) -> bool:
        return self._history_scanned

    def is_live(self) -> bool:
        return True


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
