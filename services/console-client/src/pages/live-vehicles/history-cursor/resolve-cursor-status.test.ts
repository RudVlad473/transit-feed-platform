import { describe, expect, it } from "vitest";

import { resolveCursorStatus } from "./resolve-cursor-status";

/*
 * A history from 2026-12-05T12:00:00Z with one Recording gap, from 2026-12-09T00:10:00Z to 02:40:00Z, read while the
 * recording was up to date.
 */
const HISTORY = {
    historyStartMs: Date.parse("2026-12-05T12:00:00Z"),
    recordedUntilMs: Date.parse("2026-12-12T11:59:00Z"),
    readAtMs: Date.parse("2026-12-12T12:00:00Z"),
    gaps: [{ startMs: Date.parse("2026-12-09T00:10:00Z"), endMs: Date.parse("2026-12-09T02:40:00Z") }],
};

const NOTHING_RECORDED = { ...HISTORY, historyStartMs: null, recordedUntilMs: null, gaps: [] };

const at = (moment: string) => ({ kind: "past", atMs: Date.parse(moment) }) as const;

/** The cursor at a moment nothing has been answered for. */
const unanswered = (moment: string) => ({ target: at(moment), answer: null, refusals: 0 });

describe("resolveCursorStatus in and around a gap", () => {
    it.each(["2026-12-09T00:10:01Z", "2026-12-09T01:12:00Z", "2026-12-09T02:39:59Z"])(
        "puts %s in the gap, with the gap's two times",
        (moment) => {
            const status = resolveCursorStatus(unanswered(moment), HISTORY);

            expect(status).toEqual({ kind: "gap", startMs: 1796775000000, endMs: 1796784000000 });
        },
    );

    it.each([
        ["the last time before the gap", "2026-12-09T00:10:00Z"],
        ["the time data resumes at", "2026-12-09T02:40:00Z"],
    ])("keeps %s out of the gap", (_name, moment) => {
        const status = resolveCursorStatus(unanswered(moment), HISTORY);

        expect(status).toEqual({ kind: "loading" });
    });

    it("turns a picture already shown into the gap once the gap is known", () => {
        const cursor = { target: at("2026-12-09T01:12:00Z"), answer: "picture", refusals: 0 } as const;

        const status = resolveCursorStatus(cursor, HISTORY);

        expect(status.kind).toBe("gap");
    });
});

describe("resolveCursorStatus before the history", () => {
    it("gives the start for a moment before it", () => {
        const status = resolveCursorStatus(unanswered("2026-12-05T11:59:59Z"), HISTORY);

        expect(status).toEqual({ kind: "before-history", startMs: 1796472000000 });
    });

    it("holds the moment at the start to be within the history", () => {
        const status = resolveCursorStatus(unanswered("2026-12-05T12:00:00Z"), HISTORY);

        expect(status).toEqual({ kind: "loading" });
    });

    it("holds every past moment to be before a history with nothing recorded", () => {
        const status = resolveCursorStatus(unanswered("2026-12-12T12:00:00Z"), NOTHING_RECORDED);

        expect(status).toEqual({ kind: "before-history", startMs: null });
    });

    it.each([
        ["with the history's start when that is known", HISTORY, 1796472000000],
        ["without a start when no history has been read", null, null],
    ])("takes the server's word that a moment is before the history, %s", (_name, history, startMs) => {
        const cursor = { target: at("2026-12-10T12:00:00Z"), answer: "before-history", refusals: 0 } as const;

        const status = resolveCursorStatus(cursor, history);

        expect(status).toEqual({ kind: "before-history", startMs });
    });
});

/** The cursor at a typed day and time, whose instant is not known yet. */
const typed = (answer: "before-history" | null) => ({
    target: { kind: "past", localTime: "2026-12-09T03:12:00" } as const,
    answer,
    refusals: 0,
});

describe("resolveCursorStatus of a typed time", () => {
    it.each([
        ["leaves it to the lookup, whatever the gaps", null, HISTORY, { kind: "loading" }],
        [
            "takes the server's word that it is before the history",
            "before-history",
            HISTORY,
            { kind: "before-history", startMs: 1796472000000 },
        ],
        [
            "puts it before a history with nothing recorded",
            null,
            NOTHING_RECORDED,
            { kind: "before-history", startMs: null },
        ],
    ] as const)("%s", (_name, answer, history, resolved) => {
        const status = resolveCursorStatus(typed(answer), history);

        expect(status).toEqual(resolved);
    });
});

// The feed fell silent at 06:00:00Z, and the history was read five hours later.
const SILENT = {
    ...HISTORY,
    recordedUntilMs: Date.parse("2026-12-11T06:00:00Z"),
    readAtMs: Date.parse("2026-12-11T11:00:00Z"),
    gaps: [],
};

const refused = (moment: string) => ({ target: at(moment), answer: null, refusals: 1 });

describe("resolveCursorStatus after the newest recording", () => {
    it.each([
        ["hours after it", "2026-12-11T08:00:00Z"],
        ["a second after it", "2026-12-11T06:00:01Z"],
        ["181 s old when the history was read", "2026-12-11T10:56:59Z"],
    ])("holds a refused moment %s to be unrecorded", (_name, moment) => {
        const status = resolveCursorStatus(refused(moment), SILENT);

        // 2026-12-11T06:00:00Z.
        expect(status).toEqual({ kind: "unrecorded", sinceMs: 1796968800000 });
    });

    it.each([
        ["at it", "2026-12-11T06:00:00Z", SILENT],
        ["180 s old when the history was read", "2026-12-11T10:57:00Z", SILENT],
        [
            "of which a history read at that time says nothing",
            "2026-12-11T08:00:00Z",
            { ...SILENT, readAtMs: Date.parse("2026-12-11T06:00:30Z") },
        ],
        ["without a newest recording", "2026-12-11T08:00:00Z", { ...SILENT, recordedUntilMs: null }],
    ])("goes on waiting for a refused moment %s", (_name, moment, history) => {
        const status = resolveCursorStatus(refused(moment), history);

        expect(status).toEqual({ kind: "waiting" });
    });

    it("judges a typed time by the instant it stands for", () => {
        const target = { kind: "past", localTime: "2026-12-11T10:00:00" } as const;

        const status = resolveCursorStatus({ target, answer: null, refusals: 1 }, SILENT);

        expect(status).toEqual({ kind: "unrecorded", sinceMs: 1796968800000 });
    });

    // The newest moment that can be asked for is 06:00:00Z.
    it.each([
        ["leads to the newest moment when the history starts at it", "2026-12-11T06:00:00Z", 1796968800000],
        ["has no moment to lead to when the history starts after it", "2026-12-11T06:00:01Z", null],
    ])("%s", (_name, historyStart, sinceMs) => {
        const history = { ...SILENT, historyStartMs: Date.parse(historyStart) };

        const status = resolveCursorStatus(refused("2026-12-11T08:00:00Z"), history);

        expect(status).toEqual({ kind: "unrecorded", sinceMs });
    });

    it.each([
        ["asks for it first", null, 0, "loading"],
        ["shows the picture the server gave of it", "picture", 0, "shown"],
    ] as const)("%s", (_name, answer, refusals, kind) => {
        const cursor = { target: at("2026-12-11T08:00:00Z"), answer, refusals };

        const status = resolveCursorStatus(cursor, SILENT);

        expect(status).toEqual({ kind });
    });
});

describe("resolveCursorStatus by the lookup", () => {
    it.each([
        ["loading while nothing has been answered or refused", null, 0, "loading"],
        ["waiting after one refusal", null, 1, "waiting"],
        ["waiting after more refusals", null, 4, "waiting"],
        ["shown once the picture has come", "picture", 0, "shown"],
    ] as const)("is %s", (_name, answer, refusals, kind) => {
        const cursor = { target: at("2026-12-10T12:00:00Z"), answer, refusals };

        const status = resolveCursorStatus(cursor, HISTORY);

        expect(status).toEqual({ kind });
    });

    it("follows the lookup alone before the history has been read", () => {
        const status = resolveCursorStatus(unanswered("2026-12-09T01:12:00Z"), null);

        expect(status).toEqual({ kind: "loading" });
    });

    it("is live while the cursor is live", () => {
        const status = resolveCursorStatus({ target: { kind: "live" }, answer: null, refusals: 0 }, HISTORY);

        expect(status).toEqual({ kind: "live" });
    });
});
