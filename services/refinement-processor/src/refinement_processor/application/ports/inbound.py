"""What the use cases offer their callers: their signatures, which an inbound adapter is given."""

from collections.abc import Callable

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.domain.past_moment import PastMoment
from refinement_processor.domain.recording_gaps import HistoryGaps

# The use case's signature: the decoded raw reports (the columns of
# `application.clean_live_positions_service`'s INPUT_COLUMNS, and `decodable`, true for a report
# that could be read) in, the started query out.
CleanLivePositionsPort = Callable[[DataFrame], StreamingQuery]

# The archive's signature: the decoded records of one topic in (the fields of the value schema and
# the archive's own columns), the started query out.
ArchiveRecordsPort = Callable[[DataFrame], StreamingQuery]

# The moment in milliseconds since the Unix epoch in, the picture at it out.
ReadHistoryMomentPort = Callable[[int], PastMoment]

# Where the history starts and ends now, and its gaps.
ReadHistoryGapsPort = Callable[[], HistoryGaps]
