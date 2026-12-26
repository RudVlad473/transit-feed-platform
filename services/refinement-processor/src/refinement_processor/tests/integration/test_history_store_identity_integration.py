"""What the history reader's keys may and may not do on both APIs of the history store.

The store is the pinned image with the deployed identity file, deploy/base/seaweedfs/s3.json. The
requests are raw ones, since DuckDB refuses a write by itself whatever the keys. A refusal counts
only beside the admin's success with the same request.
"""

import hashlib
import hmac
import json
import urllib.parse
import urllib.request
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from typing import NamedTuple

import pytest
from testcontainers.core.container import DockerContainer

from refinement_processor.tests.integration.conftest import (
    HISTORY_READER_KEYS,
    HISTORY_STORE_KEYS,
    HttpAnswer,
    answer_to,
)

TABLES = "/namespaces/history/tables"
SCHEMA = {
    "type": "struct",
    "schema-id": 0,
    "fields": [{"id": 1, "name": "id", "required": False, "type": "long"}],
}

Keys = dict[str, str]


class Store:
    """The catalog and the S3 API of one running store."""

    def __init__(self, container: DockerContainer) -> None:
        host = container.get_container_host_ip()
        self._catalog = f"http://{host}:{container.get_exposed_port(8181)}"
        self._s3 = f"http://{host}:{container.get_exposed_port(8333)}"

    def catalog(
        self, keys: Keys, method: str, path: str, body: dict[str, object] | None = None
    ) -> HttpAnswer:
        """One request to the catalog, logged in as the reader itself logs in."""
        form = urllib.parse.urlencode(
            {
                "grant_type": "client_credentials",
                "client_id": keys["AWS_ACCESS_KEY_ID"],
                "client_secret": keys["AWS_SECRET_ACCESS_KEY"],
            }
        )
        url = f"{self._catalog}/v1/oauth/tokens"
        request = urllib.request.Request(url, data=form.encode())  # noqa: S310  # http to a container
        login = answer_to(request)
        # A refused login is no refused request: the keys would be let in nowhere.
        assert login.status == 200, login
        return answer_to(
            urllib.request.Request(  # noqa: S310  # http to a test's container
                f"{self._catalog}/v1/history{path}",
                method=method,
                data=None if body is None else json.dumps(body).encode(),
                headers={
                    "Authorization": f"Bearer {json.loads(login.body)['access_token']}",
                    "Content-Type": "application/json",
                },
            )
        )

    def s3(self, keys: Keys, method: str, location: str, body: str | None = None) -> int:
        """One signed request for the object at an `s3://` location; the answer's status."""
        url = f"{self._s3}/{urllib.parse.quote(location.removeprefix('s3://'))}"
        data = None if body is None else body.encode()
        headers = create_signed_headers(keys, method, url, data or b"")
        request = urllib.request.Request(  # noqa: S310  # http to a test's container
            url, method=method, data=data, headers=headers
        )
        return answer_to(request).status


def create_signed_headers(keys: Keys, method: str, url: str, body: bytes) -> dict[str, str]:
    """The headers of AWS Signature Version 4 for one S3 request with no query string.

    Written here because no locked dependency signs a raw request (botocore is not one).
    """
    target = urllib.parse.urlsplit(url)
    now = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    body_hash = hashlib.sha256(body).hexdigest()
    headers = {"host": target.netloc, "x-amz-content-sha256": body_hash, "x-amz-date": now}
    signed = ";".join(headers)
    lines = [f"{name}:{value}" for name, value in headers.items()]
    canonical = "\n".join([method, target.path, "", *lines, "", signed, body_hash])
    scope = f"{now[:8]}/us-east-1/s3/aws4_request"
    digest = hashlib.sha256(canonical.encode()).hexdigest()
    key = f"AWS4{keys['AWS_SECRET_ACCESS_KEY']}".encode()
    for part in scope.split("/"):
        key = hmac.digest(key, part.encode(), "sha256")
    to_sign = "\n".join(["AWS4-HMAC-SHA256", now, scope, digest])
    signature = hmac.digest(key, to_sign.encode(), "sha256").hex()
    credential = f"{keys['AWS_ACCESS_KEY_ID']}/{scope}"
    headers["Authorization"] = (
        f"AWS4-HMAC-SHA256 Credential={credential}, SignedHeaders={signed}, Signature={signature}"
    )
    return headers


class Table(NamedTuple):
    name: str
    location: str
    metadata_location: str


@pytest.fixture(scope="module")
def store(history_store: DockerContainer) -> Store:
    """The store with the namespace `history`, made by the admin."""
    store = Store(history_store)
    created = store.catalog(HISTORY_STORE_KEYS, "POST", "/namespaces", {"namespace": ["history"]})
    assert created.status == 200, created.body
    return store


@pytest.fixture
def table(store: Store) -> Table:
    """A table of the case's own, made by the admin, with one object under its folder."""
    name = f"probe_{uuid.uuid4().hex}"
    created = store.catalog(HISTORY_STORE_KEYS, "POST", TABLES, {"name": name, "schema": SCHEMA})
    assert created.status == 200, created.body
    answer = json.loads(created.body)
    table = Table(name, answer["metadata"]["location"], answer["metadata-location"])
    assert store.s3(HISTORY_STORE_KEYS, "PUT", f"{table.location}/data/kept.parquet", "kept") == 200
    return table


@pytest.fixture
def readable_table(store: Store, table: Table) -> Table:
    """`table`, shown to be open to the reader on both APIs: its 403 then refuses the write."""
    loaded = store.catalog(HISTORY_READER_KEYS, "GET", f"{TABLES}/{table.name}")
    assert loaded.status == 200, loaded.body
    kept = f"{table.location}/data/kept.parquet"
    assert store.s3(HISTORY_READER_KEYS, "GET", kept) == 200
    return table


def commit_a_property(store: Store, keys: Keys, table: Table) -> int:
    update = {"action": "set-properties", "updates": {"probe": "committed"}}
    body: dict[str, object] = {"requirements": [], "updates": [update]}
    return store.catalog(keys, "POST", f"{TABLES}/{table.name}", body).status


def create_a_table(store: Store, keys: Keys, table: Table) -> int:
    body: dict[str, object] = {"name": f"{table.name}_new", "schema": SCHEMA}
    return store.catalog(keys, "POST", TABLES, body).status


def drop_the_table(store: Store, keys: Keys, table: Table) -> int:
    return store.catalog(keys, "DELETE", f"{TABLES}/{table.name}").status


def put_an_object(store: Store, keys: Keys, table: Table) -> int:
    return store.s3(keys, "PUT", f"{table.location}/data/probe.parquet", "probe")


def delete_an_object(store: Store, keys: Keys, table: Table) -> int:
    return store.s3(keys, "DELETE", f"{table.location}/data/kept.parquet")


class TestWhatTheReaderMayRead:
    def test_the_reader_loads_a_table_through_the_catalog(self, store: Store, table: Table) -> None:
        loaded = store.catalog(HISTORY_READER_KEYS, "GET", f"{TABLES}/{table.name}")

        assert loaded.status == 200, loaded.body

    def test_the_reader_reads_the_metadata_file_of_a_table(
        self, store: Store, table: Table
    ) -> None:
        status = store.s3(HISTORY_READER_KEYS, "GET", table.metadata_location)

        assert status == 200


class TestWhatTheReaderMayNotChange:
    @pytest.mark.parametrize(
        ("write", "accepted"),
        [
            (commit_a_property, 200),
            (create_a_table, 200),
            (drop_the_table, 204),
            (put_an_object, 200),
            (delete_an_object, 204),
        ],
    )
    def test_a_write_is_refused_to_the_reader_and_accepted_from_the_admin(
        self,
        store: Store,
        readable_table: Table,
        write: Callable[[Store, Keys, Table], int],
        accepted: int,
    ) -> None:
        statuses = (
            write(store, HISTORY_READER_KEYS, readable_table),
            write(store, HISTORY_STORE_KEYS, readable_table),
        )

        assert statuses == (403, accepted)

    def test_a_refused_put_leaves_no_object(self, store: Store, readable_table: Table) -> None:
        refused = put_an_object(store, HISTORY_READER_KEYS, readable_table)

        probe = f"{readable_table.location}/data/probe.parquet"
        assert (refused, store.s3(HISTORY_STORE_KEYS, "GET", probe)) == (403, 404)

    def test_a_refused_commit_leaves_the_table_as_it_was(
        self, store: Store, readable_table: Table
    ) -> None:
        refused = commit_a_property(store, HISTORY_READER_KEYS, readable_table)

        loaded = store.catalog(HISTORY_STORE_KEYS, "GET", f"{TABLES}/{readable_table.name}")
        kept = json.loads(loaded.body)["metadata-location"]
        assert (refused, kept) == (403, readable_table.metadata_location)
