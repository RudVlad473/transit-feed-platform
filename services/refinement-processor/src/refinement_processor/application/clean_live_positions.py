"""The use case: raw reports in, the reports worth keeping out (CLEAN-01)."""

from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.application.ports import ReadPositions, WritePositions
from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.vehicle_cleaning_processor import clean_positions


def start_cleaning(
    read: ReadPositions, write: WritePositions, thresholds: CleaningThresholds
) -> StreamingQuery:
    """Start the one query; a record that could not be read never reaches the rules."""
    readable = read().filter(F.col("decodable"))
    decided = clean_positions(readable, thresholds)
    kept = decided.filter(F.col("drop_reason").isNull())
    return write(kept.select("key", "payload", "time_ms"))
