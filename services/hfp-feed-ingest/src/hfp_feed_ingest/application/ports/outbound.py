"""What the use case sends out, as function types an adapter matches by shape."""

from collections.abc import Callable

from hfp_feed_ingest.application.dead_letter import DeadLetter

Send = Callable[[str, dict[str, object]], None]
"""Takes a record key and the record as an Avro dict."""

SendStopEvent = Callable[[str, dict[str, object]], None]
"""Takes a record key and a stop event as an Avro dict."""

Reject = Callable[[DeadLetter], None]
"""Takes the dead-letter record of a Rejected message."""

Ignore = Callable[[str], None]
"""Takes the event type or the mode of an Ignored message."""
