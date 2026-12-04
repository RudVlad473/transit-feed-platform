"""One feed message through the stages: accept, normalize, record."""

from hfp_feed_ingest.log import log_event
from hfp_feed_ingest.models import LogEvent, ParseFailure
from hfp_feed_ingest.pipeline.accept import accept
from hfp_feed_ingest.pipeline.normalize import Clock, normalize
from hfp_feed_ingest.pipeline.record import Send, record


def ingest_message(topic: str, payload: bytes, *, clock: Clock, send: Send) -> None:
    accepted = accept(topic, payload)
    if isinstance(accepted, ParseFailure):
        log_event(LogEvent.PARSE_FAILURE, reason=accepted.reason.value, topic=topic)
        return
    record(normalize(accepted, clock), send)
