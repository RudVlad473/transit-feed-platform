"""What the use case sends out and asks for, as function types an adapter matches by shape."""

from collections.abc import Callable
from datetime import datetime

from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition

GetTimePort = Callable[[], datetime]
"""Answers the time now."""

SendPositionPort = Callable[[str, VehiclePosition], None]
"""Takes a record key and a VehiclePosition."""

SendStopEventPort = Callable[[str, StopEvent], None]
"""Takes a record key and a StopEvent."""

SendDeadLetterPort = Callable[[DeadLetter], None]
"""Takes the dead-letter record of a Rejected message."""

RecordRejectedPort = Callable[[FailureReason], None]
"""Takes the reason of a Rejected message."""

RecordIgnoredPort = Callable[[str], None]
"""Takes the event type or the mode of an Ignored message."""
