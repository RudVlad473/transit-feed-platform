"""What only a running session of the image shows about `create_session`.

The built image starts one against addresses nobody listens on: a catalog is not reached until it is
used.
"""

import pytest

from refinement_processor.tests.integration.image_script import run_in_image

# So that Ryuk removes a script's container if this process is killed.
pytestmark = pytest.mark.usefixtures("reaper")

ENVIRONMENT = {
    "KAFKA_BOOTSTRAP_SERVERS": "unused:9092",
    "SCHEMA_REGISTRY_URL": "http://unused:8081",
}
CATALOG_ENVIRONMENT = ENVIRONMENT | {
    "CATALOG_URI": "http://127.0.0.1:1",
    "S3_ENDPOINT": "http://127.0.0.1:2",
    "AWS_ACCESS_KEY_ID": "marker-access-key-id",
    "AWS_SECRET_ACCESS_KEY": "marker-secret-access-key",
}

# Run inside the image: prints the command line of the session's JVM. PySpark hands each option of
# the session builder to the JVM as a `--conf` argument, and every process can read a command line.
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

# Run inside the image: decodes in 200 tasks, then prints how many fast readers outlive a full GC.
# Avro 1.12.1 never frees the fast readers it builds (AVRO-4253), and Spark's `from_avro` builds one
# in every task, so a streaming query fills the driver's heap after a few thousand batches.
PRINT_LIVE_FAST_READERS = r"""
from pyspark.sql import functions
from pyspark.sql.avro.functions import from_avro

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

spark = create_session(Settings())
schema = '{"type":"record","name":"Probe","fields":[{"name":"value","type":"long"}]}'
# One byte is the Avro encoding of a long from 0 to 63.
payload = functions.unhex(functions.format_string("%02x", (functions.col("id") % 64) * 2))
rows = spark.range(0, 200, 1, 200).select(from_avro(payload, schema).alias("record")).collect()
print("decoded", len(rows))

gateway = spark.sparkContext._gateway
jvm = spark._jvm
arguments = gateway.new_array(jvm.java.lang.Object, 1)
arguments[0] = gateway.new_array(jvm.java.lang.String, 0)
signature = gateway.new_array(jvm.java.lang.String, 1)
signature[0] = "[Ljava.lang.String;"
call = gateway.new_array(jvm.java.lang.Object, 4)
call[0] = jvm.javax.management.ObjectName("com.sun.management:type=DiagnosticCommand")
call[1] = "gcClassHistogram"
call[2] = arguments
call[3] = signature
# The image has no jcmd, and Py4J cannot call the platform server's own class, which its module
# does not export, so the method is taken from the public interface.
types = gateway.new_array(jvm.java.lang.Class, 4)
parameters = ["javax.management.ObjectName", "java.lang.String"]
parameters += ["[Ljava.lang.Object;", "[Ljava.lang.String;"]
for index, name in enumerate(parameters):
    types[index] = jvm.java.lang.Class.forName(name)
invoke = jvm.java.lang.Class.forName("javax.management.MBeanServer").getMethod("invoke", types)
server = jvm.java.lang.management.ManagementFactory.getPlatformMBeanServer()
histogram = invoke.invoke(server, call)
readers = [
    int(line.split()[1])
    for line in histogram.splitlines()
    if "org.apache.avro.io.FastReaderBuilder$RecordReader" in line
]
print("live fast readers", sum(readers))
spark.stop()
"""


def test_the_session_keeps_the_store_keys_off_the_jvm_command_line() -> None:
    command_line = run_in_image(PRINT_JVM_COMMAND_LINE, CATALOG_ENVIRONMENT)

    # The catalog's options did reach this command line, so the absences below say something.
    assert "spark.sql.catalog.lake.uri=http://127.0.0.1:1" in command_line
    assert "marker-access-key-id" not in command_line
    assert "marker-secret-access-key" not in command_line


def test_decoding_avro_leaves_no_reader_behind_per_task() -> None:
    printed = run_in_image(PRINT_LIVE_FAST_READERS, ENVIRONMENT)

    # The decode ran, so the count below says something.
    assert "decoded 200" in printed
    assert "live fast readers 0" in printed
