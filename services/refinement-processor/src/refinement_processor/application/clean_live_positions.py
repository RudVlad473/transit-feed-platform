"""The use case: raw reports in, the reports worth keeping out.

Every report left out is counted: the observations below put the count per reason in the progress
event of the micro-batch (`DataFrame.observe`), where `adapters/outbound/drop_metrics.py` reads
it. The field names of an observation are the `DropReason` values.
"""

from enum import StrEnum

from pyspark.sql import Column, DataFrame
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents

from refinement_processor.application.vehicle_cleaning_processor import clean_positions
from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.drop_reason import DropReason


class ObservationName(StrEnum):
    """The observations of a micro-batch, as its progress event names them."""

    DECODING = "decoding"
    RULES = "rules"


def _count_of(reason: DropReason, dropped: Column) -> Column:
    return F.count(F.when(dropped, 1)).alias(reason.value)


def _observe_undecodable(frame: DataFrame) -> DataFrame:
    return frame.observe(
        ObservationName.DECODING, _count_of(DropReason.UNDECODABLE, ~F.col("decodable"))
    )


def _observe_rule_drops(frame: DataFrame) -> DataFrame:
    return frame.observe(
        ObservationName.RULES,
        *[
            _count_of(reason, F.col("drop_reason") == reason.value)
            for reason in DropReason
            if reason is not DropReason.UNDECODABLE
        ],
    )


def clean_live_positions(frame: DataFrame, thresholds: CleaningThresholds) -> DataFrame:
    """The kept reports (`key`, `payload`, `time_ms`).

    A record that could not be read never reaches the rules.
    """
    readable = _observe_undecodable(frame).filter(F.col("decodable"))
    decided = _observe_rule_drops(clean_positions(readable, thresholds))
    kept = decided.filter(F.col("drop_reason").isNull())
    return kept.select("key", "payload", "time_ms")
