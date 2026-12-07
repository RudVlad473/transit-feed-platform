"""One feed message through the stages: accept, normalize, record."""

from typing import assert_never

from hfp_feed_ingest.application.accept import Accepted, Ignored, Rejected, accept
from hfp_feed_ingest.application.normalize import normalize
from hfp_feed_ingest.application.ports.inbound import Clock
from hfp_feed_ingest.application.ports.outbound import Send
from hfp_feed_ingest.application.record import record
from hfp_feed_ingest.log import LogEvent, log_event


def ingest_message(topic: str, payload: bytes, *, clock: Clock, send: Send) -> None:
    outcome = accept(topic, payload)
    match outcome:
        case Accepted():
            record(normalize(outcome, clock), send)
        case Rejected(reason=reason):
            log_event(LogEvent.PARSE_FAILURE, reason=reason.value, topic=topic)
        case Ignored(event_type=event_type):
            log_event(LogEvent.IGNORED, event_type=event_type.value, topic=topic)
        case unreachable:
            assert_never(unreachable)
