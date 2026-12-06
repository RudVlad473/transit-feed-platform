"""What the use case receives from outside, as function types an adapter matches by shape."""

from collections.abc import Callable
from datetime import datetime

Clock = Callable[[], datetime]

Send = Callable[[str, dict[str, object]], None]
"""Takes a record key and the record as an Avro dict."""
