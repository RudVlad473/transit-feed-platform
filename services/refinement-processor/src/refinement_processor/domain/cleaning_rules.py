"""The cleaning rules for one Vehicle's report (CLEAN-01). Stub that keeps every report."""

from dataclasses import dataclass

from refinement_processor.domain.drop_reason import DropReason

RULE_VERSION = 1


@dataclass(frozen=True)
class CleaningThresholds:
    max_event_ahead_seconds: int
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
    event_ms: int
    time_ms: int
    latitude: float | None
    longitude: float | None
    position_time_ms: int | None


@dataclass(frozen=True)
class Decision:
    drop_reason: DropReason | None
    time_ms: int
    state: LastKeptReport | None


def cap_event_ms(event_ms: int, ingest_ms: int, thresholds: CleaningThresholds) -> int:
    return event_ms


def decide(
    last: LastKeptReport | None, report: ReportedPosition, thresholds: CleaningThresholds
) -> Decision:
    return Decision(
        None,
        report.event_ms,
        LastKeptReport(
            report.event_ms, report.event_ms, report.latitude, report.longitude, report.event_ms
        ),
    )
