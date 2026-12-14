"""The history store's keys stay off the JVM's command line, which every process can read.

PySpark hands each option of the session builder to the JVM as a `--conf` argument, so only a
running session shows what that command line holds. The built image starts one against addresses
nobody listens on, since the catalog is not reached until it is used.
"""

import subprocess

import pytest

pytestmark = pytest.mark.integration

# Run inside the image: prints the command line of the session's JVM.
PRINT_JVM_COMMAND_LINE = r"""
from pathlib import Path

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

spark = create_session(Settings())
for process in Path("/proc").glob("[0-9]*"):
    arguments = (process / "cmdline").read_bytes().split(b"\0")
    if arguments[0].endswith(b"/java"):
        print(b" ".join(arguments).decode())
spark.stop()
"""

ENVIRONMENT = {
    "KAFKA_BOOTSTRAP_SERVERS": "unused:9092",
    "SCHEMA_REGISTRY_URL": "http://unused:8081",
    "CATALOG_URI": "http://127.0.0.1:1",
    "S3_ENDPOINT": "http://127.0.0.1:2",
    "AWS_ACCESS_KEY_ID": "marker-access-key-id",
    "AWS_SECRET_ACCESS_KEY": "marker-secret-access-key",
}


def test_the_session_keeps_the_store_keys_off_the_jvm_command_line() -> None:
    command = ["docker", "run", "--rm", "-i", "--pull=never"]
    for name, value in ENVIRONMENT.items():
        command += ["--env", f"{name}={value}"]
    command += ["refinement-processor:dev", "python", "-"]

    command_line = subprocess.run(  # noqa: S603  # a fixed command and the script above
        command, input=PRINT_JVM_COMMAND_LINE, capture_output=True, text=True, check=True
    ).stdout

    # The catalog's options did reach this command line, so the absences below say something.
    assert "spark.sql.catalog.lake.uri=http://127.0.0.1:1" in command_line
    assert "marker-access-key-id" not in command_line
    assert "marker-secret-access-key" not in command_line
