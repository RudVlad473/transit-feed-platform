"""A micro-batch's progress as the JSON that pyspark's `QueryProgressEvent.fromJson` reads."""

from collections.abc import Mapping
from typing import Any


def progress_json(**observed: Mapping[str, int]) -> dict[str, Any]:
    """Each keyword is an observation's name, with its count per drop reason."""
    return {
        "progress": {
            "id": "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
            "runId": "0d9e7c54-33a1-4f0b-8f62-5a1c9b7e2d40",
            "name": None,
            "timestamp": "2026-12-06T12:00:00.000Z",
            "batchId": 0,
            "batchDuration": 0,
            "stateOperators": [],
            "sources": [],
            "sink": {"description": "KafkaSink", "numOutputRows": 0},
            "observedMetrics": observed,
        }
    }
