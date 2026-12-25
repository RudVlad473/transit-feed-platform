"""The picture at a past moment: the cut of the reports the cleaning rules kept.

Pure: no clock. Times are integer milliseconds.
"""

import math
from collections.abc import Iterable
from dataclasses import dataclass, replace
from typing import NamedTuple

# One row of the history's positions: operator id, vehicle number, mode, Event time or none, Ingest
# time, latitude, longitude. A tuple and no dataclass: C-046 measured tuples, about 470,000 of them
# for one moment.
type PositionRow = tuple[str, str, str, int | None, int, float | None, float | None]


@dataclass(frozen=True)
class MomentWindow:
    # How far back a Vehicle's trail reaches from the moment.
    trail_ms: int
    # How long before the trail the cleaning starts, so the rules have state when the trail begins.
    warmup_ms: int
    # How long after the moment a report may be ingested and still be read.
    lookahead_ms: int
    # The least time between two points of a Vehicle's trail, and the most points it holds.
    point_spacing_ms: int
    max_points: int
    # How far a Vehicle's newest Ingest time may lie behind the newest of all before it is left out.
    age_limit_ms: int
    # How long before the moment a stop event may be ingested and still be read.
    halt_lookback_ms: int


class TrailPoint(NamedTuple):
    time_ms: int
    latitude: float
    longitude: float


@dataclass(frozen=True)
class VehicleTrail:
    operator_id: str
    vehicle_number: str
    mode: str
    ingest_time_ms: int
    points: tuple[TrailPoint, ...]


@dataclass(frozen=True)
class RunningHalt:
    """A Vehicle standing at a Stop at the moment, placed at its arrival."""

    operator_id: str
    vehicle_number: str
    mode: str
    arrival_ms: int
    latitude: float
    longitude: float


@dataclass(frozen=True)
class EndedHalt:
    """A halt that ended at or before the moment, placed at its arrival."""

    operator_id: str
    vehicle_number: str
    mode: str
    arrival_ms: int
    departure_ms: int
    latitude: float
    longitude: float


@dataclass(frozen=True)
class Halts:
    running: tuple[RunningHalt, ...] = ()
    ended: tuple[EndedHalt, ...] = ()


@dataclass(frozen=True)
class HaltRead:
    """What one read of the halts at a moment takes."""

    at_ms: int
    # The first and last Ingest time of the stop events read, both inside.
    ingest_from_ms: int
    ingest_to_ms: int
    # A halt that ended before this time is not returned.
    ended_from_ms: int
    # How far an Event time may be ahead of its Ingest time before it is capped there.
    max_event_ahead_ms: int


@dataclass(frozen=True)
class PastMoment:
    at_ms: int
    vehicles: tuple[VehicleTrail, ...]
    halts: tuple[RunningHalt, ...] = ()
    ended_halts: tuple[EndedHalt, ...] = ()

    def with_halts(self, halts: Halts) -> "PastMoment":
        """This moment with those of the halts whose Vehicle it lists."""
        listed = {(vehicle.operator_id, vehicle.vehicle_number) for vehicle in self.vehicles}
        return replace(
            self,
            halts=tuple(
                halt for halt in halts.running if (halt.operator_id, halt.vehicle_number) in listed
            ),
            ended_halts=tuple(
                halt for halt in halts.ended if (halt.operator_id, halt.vehicle_number) in listed
            ),
        )


@dataclass
class _Collected:
    mode: str
    ingest_time_ms: int
    points: list[TrailPoint]


def build_past_moment(
    at_ms: int, kept: Iterable[tuple[PositionRow, int]], window: MomentWindow
) -> PastMoment:
    """The moment from the kept reports, each with its capped time, a Vehicle's in time order.

    A report counts when its capped time is not after `at_ms`. A Vehicle's points are those of its
    counted reports from the trail before `at_ms` that have a position, thinned as console-server's
    buffer thins them. A Vehicle with no point is left out, and so is one over the age limit
    (docs/adr/tech/0023-history-read-path.md, "Age limit of a past moment").
    """
    vehicles: dict[tuple[str, str], _Collected] = {}
    oldest_ms = at_ms - window.trail_ms
    spacing_ms = window.point_spacing_ms
    # The newest Ingest time of a counted report that was ingested at or before the moment.
    newest_ms: int | None = None
    for row, time_ms in kept:
        if time_ms > at_ms:
            continue
        operator_id, vehicle_number, mode, _, ingest_ms, latitude, longitude = row
        if ingest_ms <= at_ms and (newest_ms is None or ingest_ms > newest_ms):
            newest_ms = ingest_ms
        key = (operator_id, vehicle_number)
        vehicle = vehicles.get(key)
        if vehicle is None:
            vehicle = vehicles[key] = _Collected(mode, ingest_ms, [])
        vehicle.mode = mode
        vehicle.ingest_time_ms = max(vehicle.ingest_time_ms, ingest_ms)
        if time_ms < oldest_ms or latitude is None or longitude is None:
            continue
        # NaN and infinity are no position, as in the cleaning rules, and are no JSON number.
        if not (math.isfinite(latitude) and math.isfinite(longitude)):
            continue
        points = vehicle.points
        if not points or time_ms - points[-1].time_ms >= spacing_ms:
            points.append(TrailPoint(time_ms, latitude, longitude))
    # A report ingested after the moment must not move the time the others are measured from.
    reference_ms = at_ms if newest_ms is None else newest_ms
    trails: list[VehicleTrail] = []
    for key, vehicle in vehicles.items():
        ingest_ms = min(vehicle.ingest_time_ms, reference_ms)
        if not vehicle.points or reference_ms - ingest_ms > window.age_limit_ms:
            continue
        points = vehicle.points[-window.max_points :]
        trails.append(VehicleTrail(*key, vehicle.mode, ingest_ms, tuple(points)))
    return PastMoment(at_ms, tuple(trails))
