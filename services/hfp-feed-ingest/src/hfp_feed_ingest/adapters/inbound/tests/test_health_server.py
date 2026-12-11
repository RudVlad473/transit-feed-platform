"""What the HTTP handler puts on the wire, served on a loopback port and read over HTTP."""

import threading
import urllib.error
import urllib.request
from collections.abc import Iterator
from dataclasses import dataclass
from email.message import Message
from http import HTTPStatus
from http.client import HTTPResponse
from http.server import ThreadingHTTPServer
from typing import cast

import pytest
from prometheus_client import CollectorRegistry, Counter

from hfp_feed_ingest.adapters.inbound.health_server import health_handler

# Loopback only: every other host stays blocked, as --disable-socket blocks it elsewhere.
pytestmark = pytest.mark.allow_hosts(["127.0.0.1"])


def respond_down(path: str) -> tuple[HTTPStatus, bytes]:
    return HTTPStatus.SERVICE_UNAVAILABLE, f"down: {path}".encode()


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def port(registry: CollectorRegistry) -> Iterator[int]:
    # Not serve_health, which binds every interface.
    server = ThreadingHTTPServer(("127.0.0.1", 0), health_handler(respond_down, registry))
    serving = threading.Thread(target=server.serve_forever)
    serving.start()
    try:
        yield server.server_port
    finally:
        server.shutdown()
        serving.join()
        server.server_close()


@dataclass(frozen=True)
class Answer:
    # The HTTP version (10 is HTTP/1.0), the status code and its reason.
    status_line: tuple[int, int, str]
    headers: Message
    body: bytes


def read_answer(response: HTTPResponse) -> Answer:
    status_line = (response.version, response.status, response.reason)
    return Answer(status_line, response.headers, response.read())


def get(port: int, path: str) -> Answer:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=5) as response:
            return read_answer(response)
    except urllib.error.HTTPError as refusal:
        # urllib raises for a 503; the response it read is the error's file.
        with refusal:
            return read_answer(cast("HTTPResponse", refusal.fp))


def test_metrics_answers_the_registry_in_the_prometheus_text_format(
    registry: CollectorRegistry, port: int
) -> None:
    Counter("rejected", "Rejected.", ["reason"], registry=registry).labels("invalid_topic").inc()

    answer = get(port, "/metrics")

    assert answer.status_line == (10, 200, "OK")
    assert answer.headers["Content-Type"] == "text/plain; version=1.0.0; charset=utf-8"
    assert b'rejected_total{reason="invalid_topic"} 1.0\n' in answer.body


def test_a_health_path_gets_the_answer_for_that_path_with_its_type_and_length(port: int) -> None:
    answer = get(port, "/healthz/live")

    assert answer.status_line == (10, 503, "Service Unavailable")
    assert answer.headers["Content-Type"] == "text/plain; charset=utf-8"
    assert answer.headers["Content-Length"] == "19"
    assert answer.body == b"down: /healthz/live"
