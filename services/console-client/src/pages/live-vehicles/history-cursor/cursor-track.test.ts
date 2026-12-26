import { describe, expect, it } from "vitest";

import { calculateCursorTrack } from "./cursor-track";

// 2026-12-12T12:32:07Z; the track starts seven days earlier, at 2026-12-05T12:32:07Z.
const NOW_MS = 1797078727000;

const at = (moment: string): number => Date.parse(moment);
const gap = (start: string, end: string) => ({ startMs: at(start), endMs: at(end) });

const QUARTER = "2026-12-07T06:32:07Z";
const HALF = "2026-12-09T00:32:07Z";
const THREE_QUARTERS = "2026-12-10T18:32:07Z";

/** A history as read at the present, from before the span and up to date, with the given parts of its own. */
const createHistory = (parts: Partial<NonNullable<Parameters<typeof calculateCursorTrack>[1]>>) => ({
    historyStartMs: at("2026-12-01T00:00:00Z"),
    recordedUntilMs: NOW_MS,
    readAtMs: NOW_MS,
    gaps: [],
    ...parts,
});

describe("calculateCursorTrack span and ticks", () => {
    it("spans the seven days up to the present", () => {
        const track = calculateCursorTrack(NOW_MS, null);

        expect(track).toMatchObject({ startMs: 1796473927000, endMs: 1797078727000 });
    });

    it("marks the seven Helsinki midnights inside the span with their days", () => {
        const track = calculateCursorTrack(NOW_MS, null);

        expect(track.ticks.map(({ atMs, label }) => [new Date(atMs).toISOString(), label])).toEqual([
            ["2026-12-05T22:00:00.000Z", "Sun 6 Dec"],
            ["2026-12-06T22:00:00.000Z", "Mon 7 Dec"],
            ["2026-12-07T22:00:00.000Z", "Tue 8 Dec"],
            ["2026-12-08T22:00:00.000Z", "Wed 9 Dec"],
            ["2026-12-09T22:00:00.000Z", "Thu 10 Dec"],
            ["2026-12-10T22:00:00.000Z", "Fri 11 Dec"],
            ["2026-12-11T22:00:00.000Z", "Sat 12 Dec"],
        ]);
    });

    it("places a tick by its share of the span", () => {
        const track = calculateCursorTrack(NOW_MS, null);

        // 9 h 27 min 53 s after the start, of 604,800 s.
        expect(track.ticks[0]?.fraction).toBeCloseTo(34_073 / 604_800, 10);
    });
});

describe("calculateCursorTrack hatching", () => {
    it.each([
        ["a gap inside the span", gap(QUARTER, HALF), [{ from: 0.25, to: 0.5 }]],
        ["a gap that began before the span", gap("2026-12-01T00:00:00Z", QUARTER), [{ from: 0, to: 0.25 }]],
        ["a gap that ends after the present", gap(THREE_QUARTERS, "2026-12-13T00:00:00Z"), [{ from: 0.75, to: 1 }]],
        ["no gap that ended before the span", gap("2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z"), []],
    ])("marks %s", (_name, listed, hatched) => {
        const track = calculateCursorTrack(NOW_MS, createHistory({ gaps: [listed] }));

        expect(track.hatched).toEqual(hatched);
    });

    it.each([
        // Read 180 s after three quarters of the span, so that all before them is older than any lag.
        ["what was not recorded since the newest recording", HALF, "2026-12-10T18:35:07Z", [{ from: 0.5, to: 0.75 }]],
        ["nothing where the recording is only as far behind as usual", THREE_QUARTERS, "2026-12-10T18:34:00Z", []],
    ])("marks %s", (_name, recordedUntil, readAt, hatched) => {
        const history = createHistory({ recordedUntilMs: at(recordedUntil), readAtMs: at(readAt) });

        const track = calculateCursorTrack(NOW_MS, history);

        expect(track.hatched).toEqual(hatched);
    });

    it("marks the stretch before the history begins, ahead of the gaps", () => {
        const history = createHistory({ historyStartMs: at(QUARTER), gaps: [gap(HALF, THREE_QUARTERS)] });

        const track = calculateCursorTrack(NOW_MS, history);

        expect(track.hatched).toEqual([
            { from: 0, to: 0.25 },
            { from: 0.5, to: 0.75 },
        ]);
    });

    it("marks the whole span when nothing is recorded", () => {
        const track = calculateCursorTrack(NOW_MS, createHistory({ historyStartMs: null }));

        expect(track.hatched).toEqual([{ from: 0, to: 1 }]);
    });

    it("marks nothing before the history has been read", () => {
        const track = calculateCursorTrack(NOW_MS, null);

        expect(track.hatched).toEqual([]);
    });
});
