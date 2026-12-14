"""A micro-batch's progress as the JSON that pyspark's `QueryProgressEvent.fromJson` reads."""

from collections.abc import Mapping, Sequence
from typing import Any


def progress_json(
    *,
    id: str = "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
    name: str | None = None,
    sources: Sequence[Mapping[str, Any]] = (),
    observed: Mapping[str, Mapping[str, int]] | None = None,
) -> dict[str, Any]:
    """`id` and `name` are the query's; `observed` maps an observation's name to its count per
    drop reason.
    """
    return {
        "progress": {
            "id": id,
            "runId": "0d9e7c54-33a1-4f0b-8f62-5a1c9b7e2d40",
            "name": name,
            "timestamp": "2026-12-06T12:00:00.000Z",
            "batchId": 0,
            "batchDuration": 0,
            "stateOperators": [],
            "sources": list(sources),
            "sink": {"description": "KafkaSink", "numOutputRows": 0},
            "observedMetrics": observed or {},
        }
    }
