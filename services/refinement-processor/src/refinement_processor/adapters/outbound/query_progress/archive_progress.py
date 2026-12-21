"""The archive queries' progress, read for records Kafka dropped before the archive read them.

An archive query reads with `failOnDataLoss` off, so records trimmed past its position end up in
no row and Spark only warns. A batch whose rows are fewer than its offset range, or whose end
offset is below its start, is the one trace the loss leaves, and it is logged here.
"""

from collections.abc import Mapping

from pydantic import TypeAdapter, ValidationError
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
    StreamingQueryListener,
)

from refinement_processor.log import LogEvent
from service_observability.log_line import log_event

# What Spark prints for a Kafka source's offsets: topic, then partition, then offset.
_OFFSETS = TypeAdapter(dict[str, dict[str, int]])


def _read_offsets(offsets: str) -> dict[int, int]:
    """Offset by partition; empty for what is no offsets, as for the first batch of a query."""
    try:
        by_topic = _OFFSETS.validate_json(offsets)
    except ValidationError:
        # Spark prints no start for a query's first batch, which pyspark turns into "None".
        return {}
    return {
        int(partition): offset
        for partitions in by_topic.values()
        for partition, offset in partitions.items()
    }


def skipped_offsets(start: str, end: str, rows: int) -> dict[int, int]:
    """The offsets of a batch's range that no row came from, by partition, for one partition.

    `start` and `end` are the offsets as pyspark gives a source's progress, and `rows` is how many
    rows the batch read. An end below the start counts as lost back to the start. Both raw topics
    have one partition (`contracts/event-log.json`), so the rows of a source are that partition's;
    more partitions would need the rows of each, which a source's progress does not hold.
    """
    first, last = _read_offsets(start), _read_offsets(end)
    shared = first.keys() & last.keys()
    if len(shared) > 1:
        message = f"a source of {len(shared)} partitions; the archive reads one partition"
        raise ValueError(message)
    skipped = {}
    for partition in shared:
        if last[partition] < first[partition]:
            lost = first[partition] - last[partition]
        else:
            lost = last[partition] - first[partition] - rows
        if lost > 0:
            skipped[partition] = lost
    return skipped


class ArchiveLossListener(StreamingQueryListener):
    """Logs `offsets_lost` for each batch of an archive query that skipped offsets.

    `tables` maps an archive query's name to the table it appends to; a query of any other name
    is not read.
    """

    def __init__(self, tables: Mapping[str, str]) -> None:
        self._tables = tables

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        """Nothing to do at a start."""

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        name = event.progress.name
        # An unnamed query has no table.
        table = None if name is None else self._tables.get(name)
        if table is None:
            return
        for source in event.progress.sources:
            skipped = skipped_offsets(source.startOffset, source.endOffset, source.numInputRows)
            for partition, lost in skipped.items():
                log_event(
                    LogEvent.OFFSETS_LOST,
                    table=table,
                    partition=str(partition),
                    lost=str(lost),
                    start_offset=source.startOffset,
                    end_offset=source.endOffset,
                )

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        """Nothing to do while a query is idle."""

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        """Nothing to do at an end."""
