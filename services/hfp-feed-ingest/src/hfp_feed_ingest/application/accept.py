"""The `accept` stage: an MQTT message becomes Accepted, Ignored or Rejected."""

from dataclasses import dataclass
from typing import assert_never

from hfp_feed_ingest.application.parsing.feed_payload import FeedPayload, parse_feed_payload
from hfp_feed_ingest.application.parsing.topic import TopicDescriptors, parse_topic
from hfp_feed_ingest.domain.event_type import EventType, IgnoredEventType
from hfp_feed_ingest.domain.mode import IgnoredMode
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.settings import MAX_ABS_DELAY_SECONDS


@dataclass(frozen=True)
class Accepted:
    descriptors: TopicDescriptors
    payload: FeedPayload


@dataclass(frozen=True)
class Ignored:
    what: EventType | IgnoredEventType | IgnoredMode
    """The event type or the mode the platform does not take."""


@dataclass(frozen=True)
class Rejected:
    reason: FailureReason
    key: str | None
    """The record key of the Vehicle the topic names; `None` when the topic did not parse."""


def accept(topic: str, payload: bytes) -> Accepted | Ignored | Rejected:
    descriptors = parse_topic(topic)
    if isinstance(descriptors, IgnoredEventType | IgnoredMode):
        return Ignored(descriptors)
    if isinstance(descriptors, ParseFailure):
        return Rejected(descriptors.reason, key=None)
    match descriptors.event_type:
        case EventType.VP:
            pass
        case EventType.ARR | EventType.DEP:
            # Nothing takes these yet; they are in scope, so they must not reach `hfp.dlq.v1`.
            return Ignored(descriptors.event_type)
        case unreachable:
            assert_never(unreachable)
    key = record_key(descriptors.operator_id, descriptors.vehicle_number)
    feed_payload = parse_feed_payload(payload)
    if isinstance(feed_payload, ParseFailure):
        return Rejected(feed_payload.reason, key)
    delay = feed_payload.raw_delay_seconds
    if delay is not None and abs(delay) > MAX_ABS_DELAY_SECONDS:
        return Rejected(FailureReason.DELAY_OUT_OF_BOUNDS, key)
    return Accepted(descriptors, feed_payload)
