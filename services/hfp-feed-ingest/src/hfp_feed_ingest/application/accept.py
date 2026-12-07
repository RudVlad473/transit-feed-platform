"""The `accept` stage: an MQTT message becomes Accepted, Ignored or Rejected."""

from dataclasses import dataclass

from hfp_feed_ingest.application.parsing.feed_payload import (
    FeedPayload,
    StopPayload,
    parse_feed_payload,
)
from hfp_feed_ingest.application.parsing.topic import TopicDescriptors, parse_topic
from hfp_feed_ingest.domain.event_type import IgnoredEventType
from hfp_feed_ingest.domain.mode import IgnoredMode
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.settings import MAX_ABS_DELAY_SECONDS


@dataclass(frozen=True)
class Accepted:
    descriptors: TopicDescriptors
    payload: FeedPayload


@dataclass(frozen=True)
class AcceptedStop:
    descriptors: TopicDescriptors
    payload: StopPayload


@dataclass(frozen=True)
class Ignored:
    what: IgnoredEventType | IgnoredMode
    """The event type or the mode the platform does not take."""


@dataclass(frozen=True)
class Rejected:
    reason: FailureReason
    key: str | None
    """The record key of the Vehicle the topic names; `None` when the topic did not parse."""


def accept(topic: str, payload: bytes) -> Accepted | AcceptedStop | Ignored | Rejected:
    descriptors = parse_topic(topic)
    if isinstance(descriptors, IgnoredEventType | IgnoredMode):
        return Ignored(descriptors)
    if isinstance(descriptors, ParseFailure):
        return Rejected(descriptors.reason, key=None)
    key = record_key(descriptors.operator_id, descriptors.vehicle_number)
    feed_payload = parse_feed_payload(payload, descriptors.event_type)
    if isinstance(feed_payload, ParseFailure):
        return Rejected(feed_payload.reason, key)
    delay = feed_payload.raw_delay_seconds
    if delay is not None and abs(delay) > MAX_ABS_DELAY_SECONDS:
        return Rejected(FailureReason.DELAY_OUT_OF_BOUNDS, key)
    if isinstance(feed_payload, StopPayload):
        return AcceptedStop(descriptors, feed_payload)
    return Accepted(descriptors, feed_payload)
