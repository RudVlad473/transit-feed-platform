"""Liveness and readiness: HealthState and the two endpoints that report it.

Live means the process saw something recently (a connect, a disconnect or a message), so a hung
MQTT loop is restarted, and that no produced message has waited longer than the timeout for its
delivery report, so a producer that cannot reach the broker is restarted too. Ready means it is
connected and has a producer, so traffic is not routed to a pod that cannot yet do its job.
"""

from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

LIVENESS_TIMEOUT = timedelta(seconds=120)


class HealthState:
    def __init__(
        self, clock: Callable[[], datetime], liveness_timeout: timedelta = LIVENESS_TIMEOUT
    ) -> None:
        self._clock = clock
        self._liveness_timeout = liveness_timeout
        self._newest_event = clock()
        self._undelivered_since: datetime | None = None
        self._is_connected = False
        self._has_producer = False

    def connected(self) -> None:
        self._is_connected = True
        self._newest_event = self._clock()

    def disconnected(self) -> None:
        self._is_connected = False
        self._newest_event = self._clock()

    def message_seen(self) -> None:
        self._newest_event = self._clock()

    def producer_ready(self) -> None:
        self._has_producer = True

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
        return now - self._newest_event <= self._liveness_timeout and not waiting_too_long

    def is_ready(self) -> bool:
        return self._is_connected and self._has_producer


def health_response(state: HealthState, path: str) -> tuple[HTTPStatus, bytes]:
    """One word and a status; no detail leaves the process (T-01-20)."""
    match urlsplit(path).path:
        case "/healthz/live":
            healthy = state.is_live()
        case "/healthz/ready":
            healthy = state.is_ready()
        case _:
            return HTTPStatus.NOT_FOUND, b"unknown"
    return (HTTPStatus.OK, b"ok") if healthy else (HTTPStatus.SERVICE_UNAVAILABLE, b"down")


def serve_health(state: HealthState, port: int) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            status, body = health_response(state, self.path)
            self.send_response(status)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: object) -> None:
            """Probes every few seconds would fill the log; the answers carry no information."""

    # The empty host binds every interface, as a container needs.
    return ThreadingHTTPServer(("", port), Handler)
