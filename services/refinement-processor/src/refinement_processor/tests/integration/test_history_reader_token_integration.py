"""The history reader still reads once the store refuses the token it attached with.

The store is the pinned image, told to issue tokens that live 10 s where the cluster's live 3600 s,
and the reader's attach is the built image's own.
"""

import pytest
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.integration.conftest import (
    HISTORY_ENVIRONMENT,
    HISTORY_READER_ENVIRONMENT,
)
from refinement_processor.tests.integration.image_script import run_in_image

TOKEN_SECONDS = 10

# Prints the rows the reader sees before and after the wait, and between them the store's status for
# a token of the reader's age, fresh and after the wait.
SCRIPT = """
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

from refinement_processor.adapters.outbound.iceberg import history_rows
from refinement_processor.settings import Settings

QUERY = "SELECT n FROM lake.probe.rows ORDER BY n"


def fetch_token(settings):
    form = {
        "grant_type": "client_credentials",
        "client_id": settings.aws_access_key_id,
        "client_secret": settings.aws_secret_access_key.get_secret_value(),
    }
    url = settings.catalog_uri + "/v1/oauth/tokens"
    with urllib.request.urlopen(url, urllib.parse.urlencode(form).encode()) as answer:
        return json.load(answer)["access_token"]


def fetch_status(settings, token):
    url = settings.catalog_uri + "/v1/history/namespaces/probe/tables/rows"
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(request) as answer:
            return answer.status
    except urllib.error.HTTPError as refused:
        return refused.code


# The writer is only the test's: the reader's attach, told that it may write.
read_query = history_rows._read_query
history_rows._read_query = lambda name: read_query(name).replace(
    "ACCESS_DELEGATION_MODE 'none'", "ACCESS_DELEGATION_MODE 'none', READ_ONLY false"
)
writer = history_rows.connect_lake(Settings(
    aws_access_key_id=os.environ["WRITER_KEY"], aws_secret_access_key=os.environ["WRITER_SECRET"]
))
history_rows._read_query = read_query
writer.execute("CREATE SCHEMA lake.probe")
writer.execute("CREATE TABLE lake.probe.rows (n INTEGER)")
writer.execute("INSERT INTO lake.probe.rows VALUES (1)")

settings = Settings()
reader = history_rows.connect_lake(settings)
token = fetch_token(settings)
print(json.dumps(reader.execute(QUERY).fetchall()))
print(fetch_status(settings, token))
time.sleep(int(os.environ["TOKEN_SECONDS"]) + 2)
print(fetch_status(settings, token))
writer.execute("INSERT INTO lake.probe.rows VALUES (2)")
print(json.dumps(reader.execute(QUERY).fetchall()))
"""


@pytest.fixture(scope="module")
def history_store_environment() -> dict[str, str]:
    return {"ICEBERG_OAUTH_TOKEN_EXPIRY": str(TOKEN_SECONDS)}


class TestAnExpiredCatalogToken:
    def test_the_reader_still_reads_what_is_written_after_it(
        self, history_store: DockerContainer, container_network: Network
    ) -> None:
        environment = {
            **HISTORY_READER_ENVIRONMENT,
            "WRITER_KEY": HISTORY_ENVIRONMENT["AWS_ACCESS_KEY_ID"],
            "WRITER_SECRET": HISTORY_ENVIRONMENT["AWS_SECRET_ACCESS_KEY"],
            "TOKEN_SECONDS": str(TOKEN_SECONDS),
        }

        printed = run_in_image(SCRIPT, environment, network=container_network.name)

        assert printed.splitlines()[-4:] == ["[[1]]", "200", "401", "[[1], [2]]"]
