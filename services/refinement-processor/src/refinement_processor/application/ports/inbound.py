"""What brings data into the use case, as callables its caller supplies."""

from collections.abc import Callable

from pyspark.sql import DataFrame

# The raw reports as a streaming frame with the columns of `domain.vehicle_cleaning_processor`'s
# INPUT_COLUMNS, and `decodable`, true for a report that could be read.
ReadPositions = Callable[[], DataFrame]
