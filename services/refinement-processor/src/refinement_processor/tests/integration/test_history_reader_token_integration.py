"""The history reader's catalog token is renewed once it has expired.

The store is the pinned image and the reader's attach is the built image's own. The extension's
test setting makes the token count as expired, so no case waits out the store's 3600 s.
"""

from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.integration.conftest import HISTORY_READER_ENVIRONMENT
from refinement_processor.tests.integration.image_script import run_in_image

# Prints the number of token requests the reader sends for one query made with an expired token.
SCRIPT = """
import duckdb

from refinement_processor.adapters.outbound.iceberg.history_rows import connect_lake
from refinement_processor.settings import Settings

lake = connect_lake(Settings())
lake.execute("SET iceberg_test_force_token_expiry = true")
lake.execute("CALL enable_logging('HTTP')")
try:
    lake.execute("SELECT * FROM lake.history.absent")
except duckdb.CatalogException:
    pass
print(lake.execute(
    "SELECT count(*) FROM duckdb_logs_parsed('HTTP') WHERE request.url LIKE '%/v1/oauth/tokens'"
).fetchone()[0])
"""


class TestAnExpiredCatalogToken:
    def test_the_reader_asks_for_a_new_token(
        self, history_store: DockerContainer, container_network: Network
    ) -> None:
        printed = run_in_image(SCRIPT, HISTORY_READER_ENVIRONMENT, network=container_network.name)

        assert int(printed.splitlines()[-1]) >= 1
