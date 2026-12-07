"""One feed message through the stages: accept, normalize, record."""

from hfp_feed_ingest.application.accept import accept
from hfp_feed_ingest.application.normalize import normalize
from hfp_feed_ingest.application.ports.inbound import Clock
from hfp_feed_ingest.application.ports.outbound import Send
from hfp_feed_ingest.application.record import record
from hfp_feed_ingest.domain.parse_failure import ParseFailure
from hfp_feed_ingest.log import LogEvent, log_event


def ingest_message(topic: str, payload: bytes, *, clock: Clock, send: Send) -> None:
    accepted = accept(topic, payload)
    if isinstance(accepted, ParseFailure):
        log_event(LogEvent.PARSE_FAILURE, reason=accepted.reason.value, topic=topic)
        return
    record(normalize(accepted, clock), send)
