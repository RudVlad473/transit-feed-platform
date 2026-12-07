"""What the use case sends out, as function types an adapter matches by shape."""

from collections.abc import Callable

Send = Callable[[str, dict[str, object]], None]
"""Takes a record key and the record as an Avro dict."""
