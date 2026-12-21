"""What the use case offers its callers: its own signature, which an inbound adapter is given."""

from collections.abc import Callable

IngestMessagePort = Callable[[str, bytes, bool], None]
"""What the use case offers its callers: takes a feed message's topic, its payload and whether the
topic was UTF-8."""
