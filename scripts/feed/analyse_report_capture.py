#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = []
# ///
"""What the console's vehicle stream does to a trail head, from a capture of the stream.

    timeout 45 curl -sN http://127.0.0.1:18473/api/v1/vehicle-positions/stream > /tmp/stream.txt
    scripts/feed/analyse_report_capture.py /tmp/stream.txt

Four parts, each answering one question about motion that looks staggered on the map:

  lag       How late does a report arrive after its own timestamp, and is that growing?
  cadence   How often does a vehicle report, and how often does a report repeat the position
            before it?
  playhead  Does the trails' 3 s playhead delay leave every vehicle a report to move towards?
  head      How does a trail head move at 60 frames a second, with every report kept and with a
            repeated position within MAX_HOLD seconds of the last point dropped (the rule of
            vehicle-state.ts)?

The input is the server-sent-event text as it came off the wire; only `data:` lines of
vehicle-position events (those with an event_time) are read. Findings and the numbers of
2026-11-30 are in docs/engineering-practices/PERFORMANCE.md.
"""

import argparse
import json
import math
import statistics
from bisect import bisect_right
from collections import defaultdict
from datetime import datetime
from itertools import pairwise

# project.toml [cleaning] max_repeat_seconds (the console client's rule until phase 3): a repeat
# within this many seconds of the last point is dropped.
MAX_HOLD = 3.0
FPS = 60.0
# A trail head that moves less than this between two frames is standing still (metres).
STILL_METRES = 0.02
# A run of still frames this long is a pause, not a stop at a station (0.1 s to 2.5 s at 60 fps).
PAUSE_FRAMES = range(6, 151)
PLAYHEAD_DELAY = 3.0


def seconds(value: str) -> float:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def read_reports(path: str) -> list[tuple[float, float, tuple[str, str], str, float, float]]:
    """(event, ingest, vehicle key, mode, latitude, longitude) per report, by ingest time."""
    reports = []
    with open(path, encoding="utf-8") as stream:
        for line in stream:
            if not line.startswith("data: {") or '"event_time"' not in line:
                continue
            d = json.loads(line[6:])
            key = (d["operator_id"], d["vehicle_number"])
            reports.append(
                (
                    seconds(d["event_time"]),
                    seconds(d["ingest_time"]),
                    key,
                    d.get("mode", "?"),
                    d["latitude"],
                    d["longitude"],
                )
            )
    return sorted(reports, key=lambda r: r[1])


def metres(a: tuple[float, float], b: tuple[float, float]) -> float:
    return math.hypot((b[0] - a[0]) * 111000, (b[1] - a[1]) * 55500)


def lag(reports: list) -> None:
    lags = [ingest - event for event, ingest, *_ in reports]
    q = statistics.quantiles(lags, n=100)
    print(f"reports {len(reports)}  vehicles {len({r[2] for r in reports})}")
    print(
        f"arrival lag (ingest - event) s: median {statistics.median(lags):.2f}  "
        f"p90 {q[89]:.2f}  p99 {q[98]:.2f}  max {max(lags):.2f}"
    )
    t0 = reports[0][1]
    xs = [r[1] - t0 for r in reports]
    mx, my = statistics.fmean(xs), statistics.fmean(lags)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, lags, strict=True)) / sum(
        (x - mx) ** 2 for x in xs
    )
    print(f"lag drift: {slope * 60:+.2f} s of extra lag per minute")
    bins: dict[int, int] = defaultdict(int)
    for _, ingest, *_ in reports:
        bins[int((ingest - t0) / 0.25)] += 1
    counts = [bins.get(i, 0) for i in range(int((reports[-1][1] - t0) / 0.25))]
    print(
        f"reports per 250 ms at the platform: mean {statistics.fmean(counts):.0f}  "
        f"max {max(counts)}  empty bins {sum(c == 0 for c in counts) / len(counts):.0%}"
    )


def cadence(reports: list) -> None:
    by_vehicle = defaultdict(list)
    for event, _, key, mode, lat, lon in reports:
        by_vehicle[key].append((event, lat, lon, mode))
    modes: dict[str, dict] = defaultdict(lambda: {"gaps": [], "same": 0})
    for rows in by_vehicle.values():
        rows.sort()
        for (e0, la0, lo0, mode), (e1, la1, lo1, _) in pairwise(rows):
            modes[mode]["gaps"].append(e1 - e0)
            modes[mode]["same"] += (la0, lo0) == (la1, lo1)
    print("mode    pairs  median gap s  repeats the previous position")
    for mode, m in sorted(modes.items(), key=lambda kv: -len(kv[1]["gaps"])):
        if len(m["gaps"]) >= 50:
            print(
                f"{mode:7} {len(m['gaps']):6d}  {statistics.median(m['gaps']):12.2f}  "
                f"{m['same'] / len(m['gaps']):28.0%}"
            )


def playhead_coverage(reports: list) -> None:
    """Share of vehicles whose newest report is over the playhead delay older than the newest."""
    t0 = reports[0][1]
    ingests = [r[1] for r in reports]
    shares, ages_all = [], []
    for k in range(8, int(reports[-1][1] - t0) - 1, 2):
        newest: dict = defaultdict(float)
        for event, _, key, *_ in reports[: bisect_right(ingests, t0 + k)]:
            newest[key] = max(newest[key], event)
        reference = max(newest.values())
        ages = [reference - v for v in newest.values()]
        ages_all.extend(ages)
        shares.append(sum(a > PLAYHEAD_DELAY for a in ages) / len(ages))
    q = statistics.quantiles(ages_all, n=100)
    print(
        f"newest report vs newest of any vehicle, s: median {statistics.median(ages_all):.2f}  "
        f"p90 {q[89]:.2f}  p99 {q[98]:.2f}"
    )
    print(
        f"vehicles with no report ahead of a {PLAYHEAD_DELAY:.0f} s playhead: "
        f"{statistics.fmean(shares):.0%} on average"
    )


def trail_points(points: list, *, drop_repeats: bool) -> list:
    """The points of a trail: a report with the last point's time replaces it; repeats may drop."""
    out: list = []
    for t, lat, lon in sorted(points):
        if out and out[-1][0] == t:
            out[-1] = (t, lat, lon)
        elif not (
            drop_repeats and out and out[-1][1:] == (lat, lon) and t - out[-1][0] <= MAX_HOLD
        ):
            out.append((t, lat, lon))
    return out


def head(points: list, t: float) -> tuple[float, float]:
    if t <= points[0][0]:
        return points[0][1], points[0][2]
    for (t0, a0, o0), (t1, a1, o1) in pairwise(points):
        if t0 <= t <= t1:
            f = (t - t0) / (t1 - t0) if t1 > t0 else 1.0
            return a0 + f * (a1 - a0), o0 + f * (o1 - o0)
    return points[-1][1], points[-1][2]


def head_motion(reports: list) -> None:
    """Frames a trail head spends in a pause of 0.1 to 2.5 s while its vehicle is on the move."""
    by_vehicle = defaultdict(list)
    mode_of = {}
    for event, _, key, mode, lat, lon in reports:
        by_vehicle[key].append((event, lat, lon))
        mode_of[key] = mode
    totals: dict = defaultdict(lambda: {"frames": 0, "short": 0, "pauses": 0, "vehicles": 0})
    for key, points in by_vehicle.items():
        if len(points) < 20:
            continue
        t_lo, t_hi = min(p[0] for p in points) + 6, max(p[0] for p in points) - 4
        frames = int((t_hi - t_lo) * FPS)
        for name, drop in (("all points", False), ("drop repeats", True)):
            trail = trail_points(points, drop_repeats=drop)
            positions = [head(trail, t_lo + i / FPS) for i in range(frames)]
            if frames < 60 or metres(positions[0], positions[-1]) < 20:
                continue  # parked: standing still is right, not a stagger
            run = short = pauses = 0
            # The last pair is (last position, None), so a run that ends the window is counted.
            for a, b in [*pairwise(positions), (positions[-1], None)]:
                if b is not None and metres(a, b) < STILL_METRES:
                    run += 1
                    continue
                if run in PAUSE_FRAMES:
                    short += run
                    pauses += 1
                run = 0
            t = totals[(mode_of[key], name)]
            t["frames"] += frames - 1
            t["short"] += short
            t["pauses"] += pauses
            t["vehicles"] += 1
    print("mode    rule           vehicles  frames in short pauses  pauses per vehicle per minute")
    for (mode, name), t in sorted(totals.items()):
        if t["vehicles"] >= 3:
            minutes = t["frames"] / FPS / 60
            print(
                f"{mode:7} {name:13} {t['vehicles']:8d}  {t['short'] / t['frames']:21.0%}  "
                f"{t['pauses'] / minutes:27.1f}"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("capture", help="the saved text of the vehicle-position stream")
    reports = read_reports(parser.parse_args().capture)
    for title, part in (
        ("lag", lag),
        ("cadence", cadence),
        ("playhead", playhead_coverage),
        ("head motion at 60 frames a second", head_motion),
    ):
        print(f"\n== {title}")
        part(reports)


if __name__ == "__main__":
    main()
