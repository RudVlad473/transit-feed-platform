import { describe, expect, it } from "vitest";

import type { CursorTarget } from "./cursor-kind";
import { type CursorMove, moveCursor, resolveCursorKey } from "./move-cursor";

// 2026-12-12T12:32:07.400Z by the server's clock; in whole seconds the present is 1797078727000.
const SERVER_NOW_MS = 1797078727400;
// The history starts at 2026-12-08T00:00:00Z.
const START_MS = 1796688000000;

const CONTEXT = { serverNowMs: SERVER_NOW_MS, historyStartMs: START_MS };

const LIVE: CursorTarget = { kind: "live" };
const past = (atMs: number): CursorTarget => ({ kind: "past", atMs });
const typed = (localTime: string, fromAtMs: number | null): CursorTarget => ({ kind: "past", localTime, fromAtMs });

const step = (stepMs: number): CursorMove => ({ kind: "step", stepMs });
const goTo = (date: string, time: string): CursorMove => ({ kind: "local-time", date, time });

describe("resolveCursorKey", () => {
    it.each([
        ["ArrowLeft", false, { kind: "step", stepMs: -10_000 }],
        ["ArrowDown", false, { kind: "step", stepMs: -10_000 }],
        ["ArrowRight", false, { kind: "step", stepMs: 10_000 }],
        ["ArrowUp", false, { kind: "step", stepMs: 10_000 }],
        ["ArrowLeft", true, { kind: "step", stepMs: -60_000 }],
        ["ArrowDown", true, { kind: "step", stepMs: -60_000 }],
        ["ArrowRight", true, { kind: "step", stepMs: 60_000 }],
        ["ArrowUp", true, { kind: "step", stepMs: 60_000 }],
        ["PageUp", false, { kind: "step", stepMs: 3_600_000 }],
        ["PageDown", false, { kind: "step", stepMs: -3_600_000 }],
        ["Home", false, { kind: "start" }],
        ["End", false, { kind: "live" }],
        ["Tab", false, null],
        ["Enter", false, null],
        ["a", true, null],
    ])("reads %s, with Shift %s", (key, shiftKey, move) => {
        const resolved = resolveCursorKey({ key, shiftKey });

        expect(resolved).toEqual(move);
    });
});

describe("moveCursor by a step", () => {
    it.each([
        ["from live back to 10 s before the present in whole seconds", LIVE, -10_000, past(1797078717000)],
        ["from a past moment on from that moment", past(1796969690000), 60_000, past(1796969750000)],
        ["to live when it reaches the present", past(1797078717000), 10_000, LIVE],
        ["to live when it passes the present", past(1797078717000), 60_000, LIVE],
        ["to live from live forward", LIVE, 10_000, LIVE],
        ["to the start's margin when it goes below the start", past(START_MS + 9000), -10_000, past(1796688060000)],
        ["to the start itself when it lands on it", past(START_MS + 10_000), -10_000, past(1796688000000)],
        [
            "to the start's margin forward from before the history",
            past(START_MS - 3_600_000),
            10_000,
            past(1796688060000),
        ],
        [
            "from the instant a typed time was entered at",
            typed("2026-12-01T00:00:00", 1796969690000),
            -10_000,
            past(1796969680000),
        ],
        [
            "from the present after a typed time entered from live",
            typed("2026-12-01T00:00:00", null),
            -10_000,
            past(1797078717000),
        ],
    ])("moves %s", (_name, target, stepMs, moved) => {
        const result = moveCursor(target, step(stepMs), CONTEXT);

        expect(result).toEqual(moved);
    });

    it("stops at the margin after the track's start when the history's start is not known", () => {
        const context = { serverNowMs: SERVER_NOW_MS, historyStartMs: null };

        const result = moveCursor(past(1796473928000), step(-10_000), context);

        // 2026-12-05T12:32:07Z is where the track starts.
        expect(result).toEqual(past(1796473987000));
    });
});

describe("moveCursor to a moment", () => {
    it.each([
        ["an earlier instant", { kind: "to", atMs: 1796969690000 }, past(1796969690000)],
        ["live for the present", { kind: "to", atMs: 1797078727000 }, LIVE],
        ["live for a later instant", { kind: "to", atMs: 1797078800000 }, LIVE],
        ["an instant before the history, unchanged", { kind: "to", atMs: START_MS - 1000 }, past(1796687999000)],
        ["the start's margin for the start of the history", { kind: "start" }, past(1796688060000)],
        ["live for live", { kind: "live" }, LIVE],
    ] as const)("goes to %s", (_name, move, moved) => {
        const result = moveCursor(past(1796900000000), move, CONTEXT);

        expect(result).toEqual(moved);
    });

    // Read on a page opened 10 minutes ago: by the present, that start is no longer kept.
    it.each([
        ["for the start of the history", { kind: "start" }],
        ["for a step below the start", { kind: "step", stepMs: -3_600_000 }],
    ] as const)("counts a start read long ago from the present, %s", (_name, move) => {
        // 7 days and 10 minutes before the present.
        const context = { serverNowMs: SERVER_NOW_MS, historyStartMs: 1796473327000 };

        const result = moveCursor(past(1796474000000), move, context);

        // 60 s after 2026-12-05T12:32:07Z, the oldest moment still kept.
        expect(result).toEqual(past(1796473987000));
    });

    it("goes live for the start of a history younger than the margin", () => {
        const context = { serverNowMs: SERVER_NOW_MS, historyStartMs: 1797078700000 };

        const result = moveCursor(LIVE, { kind: "start" }, context);

        expect(result).toEqual(LIVE);
    });
});

// The present is 2026-12-12 14:32:07 in Helsinki.
describe("moveCursor to a typed day and time", () => {
    it.each([
        ["an earlier time", "2026-12-11", "08:15:00", typed("2026-12-11T08:15:00", null)],
        ["a time without seconds, at the minute's first", "2026-12-11", "08:15", typed("2026-12-11T08:15:00", null)],
        ["the last second before the present", "2026-12-12", "14:32:06", typed("2026-12-12T14:32:06", null)],
        ["a time before the history, unchanged", "2026-12-05", "00:00:00", typed("2026-12-05T00:00:00", null)],
        ["live for the present second", "2026-12-12", "14:32:07", LIVE],
        ["live for a later time", "2026-12-12", "23:59:59", LIVE],
    ])("goes to %s", (_name, date, time, moved) => {
        const result = moveCursor(LIVE, goTo(date, time), CONTEXT);

        expect(result).toEqual(moved);
    });

    it.each([
        ["an empty time", "2026-12-11", ""],
        ["an hour alone", "2026-12-11", "08"],
        ["half of the minutes", "2026-12-11", "08:1"],
        ["an hour no day has", "2026-12-11", "25:00:00"],
        ["no day", "", "08:15:00"],
    ])("makes no move for %s", (_name, date, time) => {
        const target = past(1796969690000);

        const result = moveCursor(target, goTo(date, time), CONTEXT);

        expect(result).toBe(target);
    });

    it.each([
        ["a past instant", past(1796969690000), 1796969690000],
        ["another typed time", typed("2026-12-10T00:00:00", 1796969690000), 1796969690000],
    ])("keeps the instant it was entered at, from %s", (_name, target, fromAtMs) => {
        const result = moveCursor(target, goTo("2026-12-11", "08:15:00"), CONTEXT);

        expect(result).toEqual(typed("2026-12-11T08:15:00", fromAtMs));
    });
});
