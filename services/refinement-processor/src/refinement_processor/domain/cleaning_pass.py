"""The live cleaning rule written a second time, as one loop over the rows of many Vehicles.

It is `decide` of cleaning_rules.py again, with one Vehicle's state in local variables and no
object made per report, because a past moment reads about 470,000 reports and has to be answered
within 5 s (docs/adr/tech/0023-history-read-path.md). tests/unit/test_cleaning_pass.py holds the two
equal, so a change of one rule fails until both have it. The live path keeps calling `decide`.

Pure: no clock. Times are integer milliseconds.
"""

from collections.abc import Iterable, Iterator
from math import cos, hypot, isfinite, radians

from refinement_processor.domain.cleaning_rules import (
    METRES_PER_DEGREE,
    MILLISECONDS_PER_SECOND,
    CleaningThresholds,
)
from refinement_processor.domain.past_moment import PositionRow


def clean_rows(
    rows: Iterable[PositionRow], thresholds: CleaningThresholds
) -> Iterator[tuple[PositionRow, int]]:
    """The rows the cleaning rules keep, each with its capped time.

    One Vehicle's rows follow one another, in the order they arrived. A row with no Event time is
    one the live path could not read, and is skipped as there.
    """
    ahead_ms = thresholds.max_event_ahead_seconds * MILLISECONDS_PER_SECOND
    behind_ms = thresholds.max_event_behind_seconds * MILLISECONDS_PER_SECOND
    gap_ms = thresholds.max_gap_seconds * MILLISECONDS_PER_SECOND
    repeat_ms = thresholds.max_repeat_seconds * MILLISECONDS_PER_SECOND
    max_speed_ms = thresholds.max_speed_ms
    operator: str | None = None
    vehicle: str | None = None
    # The Vehicle's last kept report: its raw and capped Event time, and the position and its time
    # of the last kept report that had one.
    last_event_ms: int | None = None
    last_time_ms = 0
    last_latitude: float | None = None
    last_longitude: float | None = None
    position_time_ms = 0
    for row in rows:
        operator_id, vehicle_number, _, event_ms, ingest_ms, latitude, longitude = row
        if event_ms is None:
            continue
        if vehicle_number != vehicle or operator_id != operator:
            operator, vehicle = operator_id, vehicle_number
            last_event_ms = last_latitude = last_longitude = None
        if ingest_ms - event_ms > behind_ms:
            continue
        time_ms = event_ms
        if time_ms > ingest_ms + ahead_ms:
            time_ms = ingest_ms + ahead_ms
        if (
            latitude is None
            or longitude is None
            or not (isfinite(latitude) and isfinite(longitude))
        ):
            latitude = longitude = None
        if last_event_ms is not None:
            if event_ms == last_event_ms or time_ms <= last_time_ms:
                continue
            if (
                latitude is not None
                and longitude is not None
                and last_latitude is not None
                and last_longitude is not None
            ):
                elapsed_ms = time_ms - position_time_ms
                if (
                    latitude == last_latitude
                    and longitude == last_longitude
                    and elapsed_ms <= repeat_ms
                ):
                    continue
                if elapsed_ms <= gap_ms:
                    north = (latitude - last_latitude) * METRES_PER_DEGREE
                    east = (
                        (longitude - last_longitude)
                        * METRES_PER_DEGREE
                        * cos(radians((last_latitude + latitude) / 2))
                    )
                    if hypot(north, east) > max_speed_ms * elapsed_ms / MILLISECONDS_PER_SECOND:
                        continue
        last_event_ms = event_ms
        last_time_ms = time_ms
        if latitude is not None:
            last_latitude, last_longitude, position_time_ms = latitude, longitude, time_ms
        yield row, time_ms
