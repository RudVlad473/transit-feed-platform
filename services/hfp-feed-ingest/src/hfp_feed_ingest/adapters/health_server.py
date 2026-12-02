"""The HTTP server the kubelet probes. What a path answers is the caller's `respond`."""

from collections.abc import Callable
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def serve_health(
    respond: Callable[[str], tuple[HTTPStatus, bytes]], port: int
) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            status, body = respond(self.path)
            self.send_response(status)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: object) -> None:
            """Probes every few seconds would fill the log; the answers carry no information."""

    # The empty host binds every interface, as a container needs.
    return ThreadingHTTPServer(("", port), Handler)
