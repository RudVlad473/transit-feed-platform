"""The use case: raw reports in, the reports worth keeping to the write port.

The cleaning rules run inside Spark's `transformWithState` (Row API): per key, the rows of a
micro-batch come in one iterator and what was last kept of the Vehicle sits in a value state that
the checkpoint holds, so it outlives a restart. `decide` is the pure rule; this module only feeds
it.

Every report left out is counted: the observations below put the count per reason in the progress
event of the micro-batch (`DataFrame.observe`), where
`adapters/outbound/query_progress/drop_metrics.py` reads it. The field names of an observation are
the `DropReasonEnum` values.
"""

from collections.abc import Iterator
from dataclasses import astuple, dataclass
from enum import StrEnum
from typing import Any

from pyspark.sql import Column, DataFrame, Row
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents
from pyspark.sql.streaming.query import StreamingQuery
from pyspark.sql.streaming.stateful_processor import (
    StatefulProcessor,
    StatefulProcessorHandle,
    TimerValues,
)
from pyspark.sql.types import (
    BinaryType,
    DoubleType,
    LongType,
    StringType,
    StructField,
    StructType,
)

from refinement_processor.application.ports.outbound import WriteCleanPositionsPort
from refinement_processor.domain.cleaning_rules import (
    CleaningThresholds,
    DropReasonEnum,
    LastKeptReport,
    ReportedPosition,
    decide,
)


@dataclass(frozen=True)
class _ValueStateDeclaration:
    name: str
    schema: StructType


LAST_KEPT_STATE = _ValueStateDeclaration(
    name="last_kept",
    # The fields of LastKeptReport, in its order.
    schema=StructType(
        [
            StructField("event_ms", LongType(), nullable=False),
            StructField("time_ms", LongType(), nullable=False),
            StructField("latitude", DoubleType(), nullable=True),
            StructField("longitude", DoubleType(), nullable=True),
            StructField("position_time_ms", LongType(), nullable=True),
        ]
    ),
)

# The columns the operator reads; the decoded record itself stays out of Python.
INPUT_COLUMNS = (
    "key",
    "partition",
    "offset",
    "payload",
    "event_ms",
    "ingest_ms",
    "latitude",
    "longitude",
)
# Every input row comes back with its capped time and, if it is not kept, the reason.
OUTPUT_SCHEMA = StructType(
    [
        StructField("key", BinaryType(), nullable=True),
        StructField("payload", BinaryType(), nullable=True),
        StructField("time_ms", LongType(), nullable=False),
        StructField("drop_reason", StringType(), nullable=True),
    ]
)


class ObservationNameEnum(StrEnum):
    """The observations of a micro-batch, as its progress event names them."""

    DECODING = "decoding"
    RULES = "rules"


class VehicleCleaningProcessor(StatefulProcessor):
    def __init__(self, thresholds: CleaningThresholds) -> None:
        self._thresholds = thresholds

    def init(self, handle: StatefulProcessorHandle) -> None:
        self._last_kept = handle.getValueState(LAST_KEPT_STATE.name, LAST_KEPT_STATE.schema)

    def handleInputRows(  # noqa: N802  # the name StatefulProcessor fixes
        self,
        key: Any,
        rows: Iterator[Any],
        timerValues: TimerValues,  # noqa: N803  # the name StatefulProcessor fixes
    ) -> Iterator[Row]:
        stored = self._last_kept.get() if self._last_kept.exists() else None
        last = None if stored is None else LastKeptReport(*stored)
        # A shuffle gives no arrival order, and the first of two copies must win: Kafka's order.
        for row in sorted(rows, key=lambda row: (row["partition"], row["offset"])):
            decision = decide(
                last,
                ReportedPosition(
                    row["event_ms"], row["ingest_ms"], row["latitude"], row["longitude"]
                ),
                self._thresholds,
            )
            last = decision.state
            reason = None if decision.drop_reason is None else decision.drop_reason.value
            yield Row(
                key=row["key"],
                payload=row["payload"],
                time_ms=decision.time_ms,
                drop_reason=reason,
            )
        if last is not None:
            self._last_kept.update(astuple(last))


def clean_positions(frame: DataFrame, thresholds: CleaningThresholds) -> DataFrame:
    """Every row of `frame` with the columns of OUTPUT_SCHEMA, decided per Vehicle key."""
    return (
        frame.select(*INPUT_COLUMNS)
        .groupBy("key")
        .transformWithState(
            statefulProcessor=VehicleCleaningProcessor(thresholds),
            outputStructType=OUTPUT_SCHEMA,
            outputMode="Append",
            timeMode="None",
        )
    )


def _count_of(reason: DropReasonEnum, dropped: Column) -> Column:
    return F.count(F.when(dropped, 1)).alias(reason.value)


def _observe_undecodable(frame: DataFrame) -> DataFrame:
    return frame.observe(
        ObservationNameEnum.DECODING, _count_of(DropReasonEnum.UNDECODABLE, ~F.col("decodable"))
    )


def _observe_rule_drops(frame: DataFrame) -> DataFrame:
    return frame.observe(
        ObservationNameEnum.RULES,
        *[
            _count_of(reason, F.col("drop_reason") == reason.value)
            for reason in DropReasonEnum
            if reason is not DropReasonEnum.UNDECODABLE
        ],
    )


def clean_live_positions(
    frame: DataFrame, thresholds: CleaningThresholds, write: WriteCleanPositionsPort
) -> StreamingQuery:
    """Hand `write` the kept reports (`key`, `payload`, `time_ms`) and return its query.

    A record that could not be read never reaches the rules.
    """
    readable = _observe_undecodable(frame).filter(F.col("decodable"))
    decided = _observe_rule_drops(clean_positions(readable, thresholds))
    kept = decided.filter(F.col("drop_reason").isNull())
    return write(kept.select("key", "payload", "time_ms"))
