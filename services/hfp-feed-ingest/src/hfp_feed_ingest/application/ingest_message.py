"""One feed message through `accept`: recorded, set aside as Rejected, or Ignored."""

from typing import assert_never

from hfp_feed_ingest.application.accept import (
    Accepted,
    AcceptedStopEvent,
    Ignored,
    Rejected,
    accept,
)
from hfp_feed_ingest.application.dead_letter import dead_letter
from hfp_feed_ingest.application.normalize import normalize, normalize_stop
from hfp_feed_ingest.application.ports.outbound import (
    GetTimePort,
    RecordIgnoredPort,
    RecordRejectedPort,
    SendDeadLetterPort,
    SendPositionPort,
    SendStopEventPort,
)
from hfp_feed_ingest.application.record import record, record_stop
from hfp_feed_ingest.domain.mode import IgnoredMode
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.log import LogEvent
from service_observability.log_line import log_event


def ingest_message(
    topic: str,
    payload: bytes,
    *,
    topic_is_utf8: bool = True,
    clock: GetTimePort,
    send: SendPositionPort,
    send_stop_event: SendStopEventPort,
    reject: SendDeadLetterPort,
    count_rejected: RecordRejectedPort,
    ignore: RecordIgnoredPort,
) -> None:
    """`topic_is_utf8` is false when `topic` is the escaped text of bytes that were not UTF-8.

    Such a message is Rejected whatever the text says: the escapes can fall in a level that
    parses as free text.
    """
    outcome = (
        accept(topic, payload) if topic_is_utf8 else Rejected(FailureReason.INVALID_TOPIC, key=None)
    )
    match outcome:
        case Accepted():
            record(normalize(outcome, clock), send)
        case AcceptedStopEvent():
            record_stop(normalize_stop(outcome, clock), send_stop_event)
        case Rejected(reason=reason):
            log_event(LogEvent.PARSE_FAILURE, reason=reason.value, topic=topic)
            letter = dead_letter(outcome, topic, payload, clock())
            reject(letter)
            count_rejected(letter.reason)
        case Ignored(what=what):
            field = "mode" if isinstance(what, IgnoredMode) else "event_type"
            log_event(LogEvent.IGNORED, **{field: what.value}, topic=topic)
            ignore(what)
        case unreachable:
            assert_never(unreachable)
