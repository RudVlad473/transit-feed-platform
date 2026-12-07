"""The use case: raw reports in, the reports worth keeping out.

Every report left out is counted: the observations below put the count per reason in the progress
event of the micro-batch (`DataFrame.observe`), where `adapters/outbound/drop_metrics.py` reads
it. The field names of an observation are the `DropReason` values.
"""

from pyspark.sql import Column, DataFrame
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.application.ports.inbound import ReadPositions
from refinement_processor.application.ports.outbound import WritePositions
from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.drop_reason import DropReason
from refinement_processor.domain.vehicle_cleaning_processor import clean_positions

DECODING_OBSERVATION = "decoding"
RULES_OBSERVATION = "rules"


def _count_of(reason: DropReason, dropped: Column) -> Column:
    return F.count(F.when(dropped, 1)).alias(reason.value)


def _observe_undecodable(frame: DataFrame) -> DataFrame:
    return frame.observe(
        DECODING_OBSERVATION, _count_of(DropReason.UNDECODABLE, ~F.col("decodable"))
    )


def _observe_rule_drops(frame: DataFrame) -> DataFrame:
    return frame.observe(
        RULES_OBSERVATION,
        *[
            _count_of(reason, F.col("drop_reason") == reason.value)
            for reason in DropReason
            if reason is not DropReason.UNDECODABLE
        ],
    )


def start_cleaning(
    read: ReadPositions, write: WritePositions, thresholds: CleaningThresholds
) -> StreamingQuery:
    """Start the one query; a record that could not be read never reaches the rules."""
    readable = _observe_undecodable(read()).filter(F.col("decodable"))
    decided = _observe_rule_drops(clean_positions(readable, thresholds))
    kept = decided.filter(F.col("drop_reason").isNull())
    return write(kept.select("key", "payload", "time_ms"))
