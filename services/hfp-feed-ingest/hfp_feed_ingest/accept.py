"""The `accept` stage: an MQTT message becomes an Accepted message or a named ParseFailure."""

from dataclasses import dataclass
from typing import assert_never

from hfp_feed_ingest.parsing import FailureReason, ParseFailure
from hfp_feed_ingest.parsing.feed_payload import FeedPayload, parse_feed_payload
from hfp_feed_ingest.parsing.topic import EventType, TopicDescriptors, parse_topic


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
            # Arrival and Departure reports are Phase 2 (ING-02).
            return ParseFailure(FailureReason.UNSUPPORTED_EVENT_TYPE)
        case unreachable:
            assert_never(unreachable)
    feed_payload = parse_feed_payload(payload)
    if isinstance(feed_payload, ParseFailure):
        return feed_payload
    return Accepted(descriptors, feed_payload)
