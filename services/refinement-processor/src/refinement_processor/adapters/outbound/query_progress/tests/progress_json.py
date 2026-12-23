"""A micro-batch's progress as the JSON that pyspark's `QueryProgressEvent.fromJson` reads."""

from collections.abc import Mapping, Sequence
from typing import Any


def source_json(
    *, start: str | None, end: str, rows: int, metrics: Mapping[str, str] | None = None
) -> dict[str, Any]:
    """A source's progress. `start` and `end` are the offsets as Spark prints them, JSON text,
    and `start` is None for a query's first batch. `metrics` is what the source reports of
    itself, each value a string as Spark gives it.
    """
    return {
        "description": "KafkaV2[Subscribe[hfp.vehicle-position.v1]]",
        "startOffset": start,
        "endOffset": end,
        "latestOffset": end,
        "numInputRows": rows,
        "inputRowsPerSecond": 0.0,
        "processedRowsPerSecond": 0.0,
        "metrics": dict(metrics or {}),
    }


def state_operator_json(
    *, commit_ms: int, rows: int, memory_bytes: int, custom_metrics: Mapping[str, int]
) -> dict[str, Any]:
    return {
        "operatorName": "transformWithStateInPySparkExec",
        "numRowsTotal": rows,
        "numRowsUpdated": 0,
        "numRowsRemoved": 0,
        "allUpdatesTimeMs": 0,
        "allRemovalsTimeMs": 0,
        "commitTimeMs": commit_ms,
        "memoryUsedBytes": memory_bytes,
        "numRowsDroppedByWatermark": 0,
        "numShufflePartitions": 2,
        "numStateStoreInstances": 2,
        "customMetrics": dict(custom_metrics),
    }


def progress_json(
    *,
    id: str = "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
    name: str | None = None,
    sources: Sequence[Mapping[str, Any]] = (),
    observed: Mapping[str, Mapping[str, int]] | None = None,
    timestamp: str = "2026-12-06T12:00:00.000Z",
    batch_id: int = 0,
    input_rows: int = 0,
    duration_ms: Mapping[str, int] | None = None,
    state_operators: Sequence[Mapping[str, Any]] = (),
) -> dict[str, Any]:
    """`id` and `name` are the query's; `observed` maps an observation's name to its count per
    drop reason. `timestamp` is the batch's trigger time as Spark prints it, and `duration_ms`
    maps a phase of the batch to its time.
    """
    return {
        "progress": {
            "id": id,
            "runId": "0d9e7c54-33a1-4f0b-8f62-5a1c9b7e2d40",
            "name": name,
            "timestamp": timestamp,
            "batchId": batch_id,
            "batchDuration": 0,
            "numInputRows": input_rows,
            "durationMs": dict(duration_ms or {}),
            "stateOperators": list(state_operators),
            "sources": list(sources),
            "sink": {"description": "KafkaSink", "numOutputRows": 0},
            "observedMetrics": observed or {},
        }
    }
