"""What the use case offers its callers: its own signature, which an inbound adapter is given."""

from collections.abc import Callable

from pyspark.sql import DataFrame

# The use case's signature: the decoded raw reports (the columns of
# `application.vehicle_cleaning_processor`'s INPUT_COLUMNS, and `decodable`, true for a report that
# could be read) in, the kept reports (`key`, `payload`, `time_ms`) out.
CleanPositions = Callable[[DataFrame], DataFrame]
