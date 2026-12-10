"""What the HTTP handler puts on the wire, over a connection held in memory: no socket is opened."""

from collections.abc import Buffer
from http import HTTPStatus
from io import BytesIO
from socket import socket
from socketserver import BaseServer
from typing import cast

from prometheus_client import CollectorRegistry, Counter

from hfp_feed_ingest.adapters.inbound.health_server import health_handler


class Connection:
    """The two calls the handler makes on its socket."""

    def __init__(self, request: bytes) -> None:
        self._request = request
        self.sent = b""

    def makefile(self, mode: str, buffering: int) -> BytesIO:
        return BytesIO(self._request)

    def sendall(self, data: Buffer) -> None:
        self.sent += bytes(data)


def respond_down(path: str) -> tuple[HTTPStatus, bytes]:
    return HTTPStatus.SERVICE_UNAVAILABLE, f"down: {path}".encode()


def get(path: str, registry: CollectorRegistry) -> tuple[bytes, list[bytes], bytes]:
    """The status line, the header lines and the body of the answer to a GET of `path`."""
    connection = Connection(f"GET {path} HTTP/1.1\r\n\r\n".encode())
    handler = health_handler(respond_down, registry)
    handler(cast(socket, connection), ("127.0.0.1", 0), cast(BaseServer, None))
    head, _, body = connection.sent.partition(b"\r\n\r\n")
    status_line, *headers = head.split(b"\r\n")
    return status_line, headers, body


def test_metrics_answers_the_registry_in_the_prometheus_text_format() -> None:
    registry = CollectorRegistry()
    Counter("rejected", "Rejected.", ["reason"], registry=registry).labels("invalid_topic").inc()

    status_line, headers, body = get("/metrics", registry)

    assert status_line == b"HTTP/1.0 200 OK"
    assert b"Content-Type: text/plain; version=1.0.0; charset=utf-8" in headers
    assert b'rejected_total{reason="invalid_topic"} 1.0\n' in body


def test_a_health_path_gets_the_answer_for_that_path_with_its_type_and_length() -> None:
    status_line, headers, body = get("/healthz/live", CollectorRegistry())

    assert status_line == b"HTTP/1.0 503 Service Unavailable"
    assert b"Content-Type: text/plain; charset=utf-8" in headers
    assert b"Content-Length: 19" in headers
    assert body == b"down: /healthz/live"
