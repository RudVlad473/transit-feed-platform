"""Process wiring: the raw event log in, the Clean event log out.

tests/test_cleaning_integration.py runs the built image against a real Kafka and registry.
"""

import signal
from pathlib import Path
from threading import Event
from types import FrameType

from pyspark.sql import DataFrame

from refinement_processor.adapters.confluent_avro import decode_positions, encode_clean_records
from refinement_processor.adapters.kafka_stream import read_raw_records, write_clean_records
from refinement_processor.adapters.schema_registry import raw_and_clean_schemas
from refinement_processor.adapters.spark_session import create_session
from refinement_processor.application.clean_live_positions import start_cleaning
from refinement_processor.settings import Settings, load_cleaning_thresholds

# How often the wait for the query is interrupted to see whether the process was told to stop.
STOP_POLL_SECONDS = 1


def main() -> None:
    settings = Settings()
    thresholds = load_cleaning_thresholds(Path(settings.project_settings_path))
    raw, clean = raw_and_clean_schemas(settings)
    spark = create_session()

    def read() -> DataFrame:
        return decode_positions(read_raw_records(spark, settings), raw)

    query = start_cleaning(
        read,
        lambda kept: write_clean_records(encode_clean_records(kept, raw, clean), settings),
        thresholds,
    )

    stop_requested = Event()

    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        stop_requested.set()

    signal.signal(signal.SIGTERM, on_sigterm)
    while query.isActive and not stop_requested.is_set():
        query.awaitTermination(STOP_POLL_SECONDS)
    if not stop_requested.is_set():
        # The query ended on its own: this raises the failure, so the process exits non-zero.
        query.awaitTermination()
    query.stop()
    spark.stop()


if __name__ == "__main__":
    main()
