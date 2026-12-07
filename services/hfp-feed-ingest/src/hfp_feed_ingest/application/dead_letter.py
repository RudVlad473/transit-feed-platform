"""The dead-letter record: what `hfp.dlq.v1` holds of a Rejected message."""

from dataclasses import dataclass
from datetime import UTC, datetime
from enum import StrEnum

from hfp_feed_ingest.application.accept import Rejected
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES


class Header(StrEnum):
    """Header names stored with the record: never rename one."""

    REASON = "reason"
    MQTT_TOPIC = "mqtt_topic"
    INGEST_TIME = "ingest_time"
    PAYLOAD_BYTES = "payload_bytes"


@dataclass(frozen=True)
class DeadLetter:
    key: str | None
    value: bytes
    headers: tuple[tuple[str, bytes], ...]

    @property
    def reason(self) -> FailureReason:
        return FailureReason(dict(self.headers)[Header.REASON].decode())


def dead_letter(
    rejected: Rejected, mqtt_topic: str, payload: bytes, ingest_time: datetime
) -> DeadLetter:
    """The value is the payload as received, not parsed, cut so that one record stays small."""
    utc_time = ingest_time.astimezone(UTC).isoformat(timespec="milliseconds")
    headers = {
        Header.REASON: rejected.reason.value,
        Header.MQTT_TOPIC: mqtt_topic,
        Header.INGEST_TIME: utc_time.replace("+00:00", "Z"),
        Header.PAYLOAD_BYTES: str(len(payload)),
    }
    return DeadLetter(
        key=rejected.key,
        value=payload[:MAX_PAYLOAD_BYTES],
        headers=tuple((name.value, text.encode()) for name, text in headers.items()),
    )
