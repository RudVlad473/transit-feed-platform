"""The cleaning rules for one Vehicle's report.

Pure: no Spark and no clock. Times are integer milliseconds. A report's Event time is capped at its
Ingest time plus a limit before it is ordered or measured, so one wrong Vehicle clock cannot hold
back the Vehicle's later reports.
"""

import math
from dataclasses import dataclass
from enum import StrEnum

RULE_VERSION = 2

MILLISECONDS_PER_SECOND = 1000
# Metres per degree for the equirectangular approximation: the mean Earth radius times pi over 180.
METRES_PER_DEGREE = 111195


class DropReasonEnum(StrEnum):
    """Why the processor leaves a report off the Clean event log."""

    TOO_OLD = "too_old"
    DUPLICATE = "duplicate"
    NOT_NEWER = "not_newer"
    SAME_POSITION = "same_position"
    IMPOSSIBLE_JUMP = "impossible_jump"
    UNDECODABLE = "undecodable"


@dataclass(frozen=True)
class CleaningThresholds:
    max_event_ahead_seconds: int
    max_event_behind_seconds: int
    max_gap_seconds: int
    max_speed_ms: float
    max_repeat_seconds: int


@dataclass(frozen=True)
class ReportedPosition:
    event_ms: int
    ingest_ms: int
    latitude: float | None
    longitude: float | None


@dataclass(frozen=True)
class LastKeptReport:
    """What is kept of a Vehicle's last kept report.

    `event_ms` is the raw Event time, `time_ms` the capped one. The coordinates and
    `position_time_ms` come from the last kept report that had a position, which need not be
    this one.
    """

    event_ms: int
    time_ms: int
    latitude: float | None
    longitude: float | None
    position_time_ms: int | None


@dataclass(frozen=True)
class Decision:
    """`drop_reason` is None for a kept report. A dropped report leaves `state` as it was."""

    drop_reason: DropReasonEnum | None
    time_ms: int
    state: LastKeptReport | None


@dataclass(frozen=True)
class _Position:
    latitude: float
    longitude: float


def cap_event_ms(event_ms: int, ingest_ms: int, thresholds: CleaningThresholds) -> int:
    return min(event_ms, ingest_ms + thresholds.max_event_ahead_seconds * MILLISECONDS_PER_SECOND)


def _position(latitude: float | None, longitude: float | None) -> _Position | None:
    if latitude is None or longitude is None:
        return None
    if not (math.isfinite(latitude) and math.isfinite(longitude)):
        return None
    return _Position(latitude, longitude)


def _distance_metres(a: _Position, b: _Position) -> float:
    north = (b.latitude - a.latitude) * METRES_PER_DEGREE
    east = (
        (b.longitude - a.longitude)
        * METRES_PER_DEGREE
        * math.cos(math.radians((a.latitude + b.latitude) / 2))
    )
    return math.hypot(north, east)


def _drop_reason_against_position(
    last_position: _Position,
    position_time_ms: int,
    position: _Position,
    time_ms: int,
    thresholds: CleaningThresholds,
) -> DropReasonEnum | None:
    elapsed_ms = time_ms - position_time_ms
    if (
        position == last_position
        and elapsed_ms <= thresholds.max_repeat_seconds * MILLISECONDS_PER_SECOND
    ):
        return DropReasonEnum.SAME_POSITION
    if elapsed_ms > thresholds.max_gap_seconds * MILLISECONDS_PER_SECOND:
        return None
    # Distance against speed times seconds, so an elapsed time cannot divide.
    if (
        _distance_metres(last_position, position)
        > thresholds.max_speed_ms * elapsed_ms / MILLISECONDS_PER_SECOND
    ):
        return DropReasonEnum.IMPOSSIBLE_JUMP
    return None


def decide(
    last: LastKeptReport | None, report: ReportedPosition, thresholds: CleaningThresholds
) -> Decision:
    time_ms = cap_event_ms(report.event_ms, report.ingest_ms, thresholds)
    position = _position(report.latitude, report.longitude)

    behind_ms = report.ingest_ms - report.event_ms
    if behind_ms > thresholds.max_event_behind_seconds * MILLISECONDS_PER_SECOND:
        return Decision(DropReasonEnum.TOO_OLD, time_ms, last)

    if last is not None:
        if report.event_ms == last.event_ms:
            return Decision(DropReasonEnum.DUPLICATE, time_ms, last)
        if time_ms <= last.time_ms:
            return Decision(DropReasonEnum.NOT_NEWER, time_ms, last)
        last_position = _position(last.latitude, last.longitude)
        if position is not None and last_position is not None and last.position_time_ms is not None:
            reason = _drop_reason_against_position(
                last_position, last.position_time_ms, position, time_ms, thresholds
            )
            if reason is not None:
                return Decision(reason, time_ms, last)

    if position is not None:
        return Decision(
            None,
            time_ms,
            LastKeptReport(
                report.event_ms, time_ms, position.latitude, position.longitude, time_ms
            ),
        )
    if last is None:
        return Decision(None, time_ms, LastKeptReport(report.event_ms, time_ms, None, None, None))
    return Decision(
        None,
        time_ms,
        LastKeptReport(
            report.event_ms, time_ms, last.latitude, last.longitude, last.position_time_ms
        ),
    )
