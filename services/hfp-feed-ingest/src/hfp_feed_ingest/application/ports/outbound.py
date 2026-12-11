"""What the use case sends out, as function types an adapter matches by shape."""

from collections.abc import Callable

from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition

Send = Callable[[str, VehiclePosition], None]
"""Takes a record key and a VehiclePosition."""

SendStopEvent = Callable[[str, StopEvent], None]
"""Takes a record key and a StopEvent."""

Reject = Callable[[DeadLetter], None]
"""Takes the dead-letter record of a Rejected message."""

Ignore = Callable[[str], None]
"""Takes the event type or the mode of an Ignored message."""
