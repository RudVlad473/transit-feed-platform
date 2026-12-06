"""The HTTP server the kubelet probes and Prometheus scrapes, on one port.

`/metrics` is the registry's text exposition; every other path is the caller's `respond_health`.
"""

from collections.abc import Callable
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, generate_latest

METRICS_PATH = "/metrics"
PLAIN_TEXT = "text/plain; charset=utf-8"


def serve_health(
    respond_health: Callable[[str], tuple[HTTPStatus, bytes]],
    registry: CollectorRegistry,
    port: int,
) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if urlsplit(self.path).path == METRICS_PATH:
                status, body, content_type = (
                    HTTPStatus.OK,
                    generate_latest(registry),
                    CONTENT_TYPE_LATEST,
                )
            else:
                status, body = respond_health(self.path)
                content_type = PLAIN_TEXT
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: object) -> None:
            """Probes every few seconds would fill the log; the answers carry no information."""

    # The empty host binds every interface, as a container needs.
    return ThreadingHTTPServer(("", port), Handler)
