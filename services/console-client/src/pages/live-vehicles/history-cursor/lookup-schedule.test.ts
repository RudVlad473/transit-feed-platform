import { isNil } from "es-toolkit";
import { describe, expect, it } from "vitest";

import { applyLookupEvent, IDLE_SCHEDULE, type LookupEvent, selectLookupMoment } from "./lookup-schedule";
import { resolveCursorStatus } from "./resolve-cursor-status";

// Past moments, told apart by their value alone. The times of the events are on a clock of their own, from 0.
const FIRST = 1_000_000;
const SECOND = 2_000_000;
const THIRD = 3_000_000;

const PICTURE = {
    kind: "picture",
    picture: { atMs: 1_000_000, trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 },
} as const;
const REFUSAL = { kind: "try-again", retryAfterMs: 5000 } as const;

const createSelection = (atMs: number | null, nowMs: number): LookupEvent => ({
    kind: "selected",
    moment: isNil(atMs) ? null : { atMs },
    nowMs,
});
const createWake = (nowMs: number): LookupEvent => ({ kind: "elapsed", nowMs });
const createAnswer = (outcome: typeof PICTURE | typeof REFUSAL, nowMs: number): LookupEvent => ({
    kind: "answered",
    outcome,
    nowMs,
});

/** The schedule after the events, in order, and the moments they had looked up. */
const applyEvents = (events: readonly LookupEvent[]) => {
    let schedule = IDLE_SCHEDULE;
    const asked: number[] = [];
    for (const event of events) {
        const step = applyLookupEvent(schedule, event);
        schedule = step.schedule;
        if (!isNil(step.ask)) {
            asked.push("atMs" in step.ask ? step.ask.atMs : Number.NaN);
        }
    }
    return { schedule, asked };
};

// FIRST was selected at 0 and asked at 250.
const FIRST_UNDER_WAY = [createSelection(FIRST, 0), createWake(250)];
// Its lookup was refused at 1000, to be asked again from 6000.
const FIRST_REFUSED = [...FIRST_UNDER_WAY, createAnswer(REFUSAL, 1000)];

describe("applyLookupEvent on a new selection", () => {
    it("asks for nothing until the selection has stood still for 250 ms", () => {
        const { schedule } = applyEvents([createSelection(FIRST, 0)]);

        const step = applyLookupEvent(schedule, createWake(249));

        expect(step).toMatchObject({ ask: null, wakeAtMs: 250 });
    });

    it("asks the selection once it has stood still for 250 ms", () => {
        const { schedule } = applyEvents([createSelection(FIRST, 0)]);

        const step = applyLookupEvent(schedule, createWake(250));

        expect(step).toMatchObject({ ask: { atMs: FIRST }, wakeAtMs: null });
    });

    it("sends one request, for the last one, when selections follow each other within 250 ms", () => {
        const events = [
            createSelection(FIRST, 0),
            createSelection(SECOND, 100),
            createSelection(THIRD, 200),
            createWake(250),
            createWake(450),
        ];

        const { asked } = applyEvents(events);

        expect(asked).toEqual([THIRD]);
    });
});

describe("applyLookupEvent while a lookup is under way", () => {
    const threeMoreSelections = [
        ...FIRST_UNDER_WAY,
        createSelection(SECOND, 300),
        createSelection(THIRD, 600),
        createSelection(SECOND + 1, 900),
        createWake(1150),
    ];

    it("asks for nothing more until it ends", () => {
        const { asked } = applyEvents(threeMoreSelections);

        expect(asked).toEqual([FIRST]);
    });

    it("drops the answer for a moment no longer selected and asks the newest selection", () => {
        const { schedule } = applyEvents(threeMoreSelections);

        const step = applyLookupEvent(schedule, createAnswer(PICTURE, 2000));

        expect(step).toMatchObject({ ask: { atMs: SECOND + 1 }, outcome: null });
    });

    it("drops the answer after a return to live and asks for nothing more", () => {
        const { schedule } = applyEvents([...FIRST_UNDER_WAY, createSelection(null, 300)]);

        const step = applyLookupEvent(schedule, createAnswer(REFUSAL, 2000));

        expect(step).toMatchObject({ ask: null, wakeAtMs: null, outcome: null });
    });

    it("makes a moment selected after a return to live wait for the lookup to end", () => {
        const events = [...FIRST_UNDER_WAY, createSelection(null, 300), createSelection(SECOND, 600), createWake(2000)];

        const { asked } = applyEvents(events);

        expect(asked).toEqual([FIRST]);
    });
});

describe("applyLookupEvent on the answer for the selected moment", () => {
    it("passes the picture on and asks for nothing more", () => {
        const { schedule } = applyEvents(FIRST_UNDER_WAY);

        const step = applyLookupEvent(schedule, createAnswer(PICTURE, 1000));

        expect(step).toMatchObject({ ask: null, wakeAtMs: null, outcome: PICTURE });
    });

    it("counts a refusal and wakes when its wait is over", () => {
        const { schedule } = applyEvents(FIRST_UNDER_WAY);

        const step = applyLookupEvent(schedule, createAnswer(REFUSAL, 1000));

        expect(step).toMatchObject({ ask: null, wakeAtMs: 6000, outcome: REFUSAL, schedule: { refusals: 1 } });
    });

    it("leaves the wait and the count as they were when the refused moment is selected again", () => {
        const { schedule } = applyEvents(FIRST_REFUSED);

        const step = applyLookupEvent(schedule, createSelection(FIRST, 1001));

        expect(step).toMatchObject({ ask: null, wakeAtMs: 6000, schedule: { refusals: 1 } });
    });

    it("asks the refused moment again, again and again, counting each refusal", () => {
        const events = [
            ...FIRST_REFUSED,
            createWake(6000),
            createAnswer(REFUSAL, 7000),
            createWake(12_000),
            createAnswer(REFUSAL, 13_000),
            createWake(18_000),
        ];

        const { asked, schedule } = applyEvents(events);

        expect(asked).toEqual([FIRST, FIRST, FIRST, FIRST]);
        expect(schedule.refusals).toBe(3);
    });
});

const PAST = { kind: "past", atMs: FIRST } as const;

describe("selectLookupMoment", () => {
    it.each([{ kind: "loading" }, { kind: "waiting" }] as const)(
        "selects the moment of a cursor whose status is $kind",
        (status) => {
            const moment = selectLookupMoment(PAST, status);

            expect(moment).toEqual({ atMs: FIRST });
        },
    );

    it("selects a typed time by the words it was typed as", () => {
        const target = { kind: "past", localTime: "2026-12-11T08:15:00" } as const;

        const moment = selectLookupMoment(target, { kind: "loading" });

        expect(moment).toEqual({ localTime: "2026-12-11T08:15:00" });
    });

    it.each([
        { kind: "live" },
        { kind: "shown" },
        { kind: "gap", startMs: 0, endMs: 2 * FIRST },
        { kind: "before-history", startMs: 2 * FIRST },
    ] as const)("selects nothing for a cursor whose status is $kind", (status) => {
        const moment = selectLookupMoment(PAST, status);

        expect(moment).toBeNull();
    });

    it("has a moment asked once the cursor leaves a gap, and none while it is in one", () => {
        const gap = { kind: "gap", startMs: 0, endMs: 2 * FIRST } as const;
        const outside = { kind: "past", atMs: THIRD } as const;
        const events: LookupEvent[] = [
            { kind: "selected", moment: selectLookupMoment(PAST, gap), nowMs: 0 },
            createWake(250),
            { kind: "selected", moment: selectLookupMoment(outside, { kind: "loading" }), nowMs: 300 },
            createWake(550),
        ];

        const { asked } = applyEvents(events);

        expect(asked).toEqual([THIRD]);
    });

    it("has a refused moment asked no more once the history holds it to be unrecorded", () => {
        // Nothing recorded since the first millisecond, and the history read 200 s after the moment.
        const history = { historyStartMs: 0, recordedUntilMs: 1, readAtMs: FIRST + 200_000, gaps: [] };
        const status = resolveCursorStatus({ target: PAST, answer: null, refusals: 1 }, history);
        const events: LookupEvent[] = [
            ...FIRST_REFUSED,
            { kind: "selected", moment: selectLookupMoment(PAST, status), nowMs: 1000 },
            createWake(60_000),
        ];

        const { asked } = applyEvents(events);

        expect(asked).toEqual([FIRST]);
    });
});

describe("applyLookupEvent on a selection during the wait after a refusal", () => {
    it("asks the new moment without the rest of that wait", () => {
        const { schedule } = applyEvents([...FIRST_REFUSED, createSelection(SECOND, 2000)]);

        const step = applyLookupEvent(schedule, createWake(2250));

        expect(step).toMatchObject({ ask: { atMs: SECOND } });
    });

    it("counts the refusals from 0 again", () => {
        const { schedule } = applyEvents(FIRST_REFUSED);

        const step = applyLookupEvent(schedule, createSelection(SECOND, 2000));

        expect(step.schedule.refusals).toBe(0);
    });
});
