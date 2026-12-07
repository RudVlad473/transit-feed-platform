"""The dead letter: what the platform keeps of a Rejected message."""

from dataclasses import dataclass
from datetime import datetime

from hfp_feed_ingest.application.accept import Rejected
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES


@dataclass(frozen=True)
class DeadLetter:
    key: str | None
    payload: bytes
    payload_bytes: int
    """The length as received, which `payload` falls short of when it was cut."""
    reason: FailureReason
    mqtt_topic: str
    ingest_time: datetime


def dead_letter(
    rejected: Rejected, mqtt_topic: str, payload: bytes, ingest_time: datetime
) -> DeadLetter:
    """The payload is kept as received, not parsed, cut so that one record stays small."""
    return DeadLetter(
        key=rejected.key,
        payload=payload[:MAX_PAYLOAD_BYTES],
        payload_bytes=len(payload),
        reason=rejected.reason,
        mqtt_topic=mqtt_topic,
        ingest_time=ingest_time,
    )
