"""The `accept` stage: an MQTT message becomes an Accepted message or a named ParseFailure."""

from dataclasses import dataclass
from typing import assert_never

from hfp_feed_ingest.application.parsing.feed_payload import FeedPayload, parse_feed_payload
from hfp_feed_ingest.application.parsing.topic import TopicDescriptors, parse_topic
from hfp_feed_ingest.domain.event_type import EventType
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure


@dataclass(frozen=True)
class Accepted:
    descriptors: TopicDescriptors
    payload: FeedPayload


def accept(topic: str, payload: bytes) -> Accepted | ParseFailure:
    descriptors = parse_topic(topic)
    if isinstance(descriptors, ParseFailure):
        return descriptors
    match descriptors.event_type:
        case EventType.VP:
            pass
        case EventType.ARR | EventType.DEP:
            # Arrival and departure reports are not supported.
            return ParseFailure(FailureReason.UNSUPPORTED_EVENT_TYPE)
        case unreachable:
            assert_never(unreachable)
    feed_payload = parse_feed_payload(payload)
    if isinstance(feed_payload, ParseFailure):
        return feed_payload
    return Accepted(descriptors, feed_payload)
