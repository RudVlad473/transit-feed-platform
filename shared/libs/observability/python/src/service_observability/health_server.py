"""The HTTP server the kubelet probes and Prometheus scrapes, on one port.

`/metrics` is the registry's text exposition; every other path is the caller's `respond_health`.
"""

from collections.abc import Callable
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from typing import Protocol
from urllib.parse import urlsplit

from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, generate_latest

METRICS_PATH = "/metrics"
PLAIN_TEXT = "text/plain; charset=utf-8"


class ProbeState(Protocol):
    def is_live(self) -> bool: ...

    def is_ready(self) -> bool: ...


def health_response(state: ProbeState, path: str) -> tuple[HTTPStatus, bytes]:
    """One word and a status; no detail leaves the process."""
    match urlsplit(path).path:
        case "/healthz/live":
            healthy = state.is_live()
        case "/healthz/ready":
            healthy = state.is_ready()
        case _:
            return HTTPStatus.NOT_FOUND, b"unknown"
    return (HTTPStatus.OK, b"ok") if healthy else (HTTPStatus.SERVICE_UNAVAILABLE, b"down")


class Handler(BaseHTTPRequestHandler):
    server: "HealthServer"

    def do_GET(self) -> None:
        if urlsplit(self.path).path == METRICS_PATH:
            status, body, content_type = (
                HTTPStatus.OK,
                generate_latest(self.server.registry),
                CONTENT_TYPE_LATEST,
            )
        else:
            status, body = self.server.respond_health(self.path)
            content_type = PLAIN_TEXT
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        """Probes every few seconds would fill the log; the answers carry no information."""


class HealthServer(ThreadingHTTPServer):
    """Holds what its handler answers with: the server makes a new handler for each request."""

    def __init__(
        self,
        address: tuple[str, int],
        respond_health: Callable[[str], tuple[HTTPStatus, bytes]],
        registry: CollectorRegistry,
    ) -> None:
        super().__init__(address, Handler)
        self.respond_health = respond_health
        self.registry = registry


def serve_health(
    respond_health: Callable[[str], tuple[HTTPStatus, bytes]],
    registry: CollectorRegistry,
    port: int,
) -> ThreadingHTTPServer:
    """Answer on a thread of its own, which does not hold the process, until the server's
    `shutdown`."""
    # The empty host binds every interface, as a container needs.
    server = HealthServer(("", port), respond_health, registry)
    Thread(target=server.serve_forever, daemon=True).start()
    return server
