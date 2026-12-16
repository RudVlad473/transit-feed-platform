"""The topics, key, records and serializer the event log cases hand to EventLogProducer."""

from datetime import datetime, timedelta, timezone
from typing import cast

from confluent_kafka.serialization import IntegerSerializer

from hfp_feed_ingest.adapters.outbound.event_log import ValueSerializer
from hfp_feed_ingest.application.accept import Accepted, accept
from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.application.normalize import normalize
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic, fixed_clock


def position(payload: bytes | None = None) -> VehiclePosition:
    accepted = accept(example_topic(), example_payload() if payload is None else payload)
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


TOPIC = "hfp.vehicle-position.v1"
DLQ_TOPIC = "hfp.dlq.v1"
KEY = "0055/01216"
VEHICLE_POSITION = position()

DEAD_LETTER = DeadLetter(
    key=KEY,
    payload=b"not json",
    payload_bytes=9000,
    reason=FailureReason.JSON_DECODE_ERROR,
    mqtt_topic="/hfp/v2/x",
    # Helsinki winter time: the header must be written in UTC.
    ingest_time=datetime(2026, 12, 7, 20, 0, 0, 123000, tzinfo=timezone(timedelta(hours=2))),
)

# confluent_kafka's serializer of integers: handed a record, it raises the library's own
# SerializationError. A dead letter is raw bytes and never reaches it.
INTEGER_SERIALIZER = cast("ValueSerializer", IntegerSerializer())
