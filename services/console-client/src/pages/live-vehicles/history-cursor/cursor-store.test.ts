import { beforeEach, describe, expect, it } from "vitest";

import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";

// 2026-12-11T06:15:00.400Z by the server's clock; in whole seconds the present is 1796969700000.
const SERVER_NOW_MS = 1796969700400;

const PICTURE = {
    kind: "picture",
    picture: { atMs: 1796969690000, trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 },
} as const;
const REFUSAL = { kind: "try-again", retryAfterMs: 5000 } as const;

const held = () => useCursorStore.getState();

const stepBy = (stepMs: number, serverNowMs: number) => {
    held().move({ kind: "step", stepMs }, serverNowMs);
};
const goTo = (date: string, time: string) => {
    held().move({ kind: "local-time", date, time }, SERVER_NOW_MS);
};

beforeEach(() => {
    held().returnToLive();
    useRecordingHistoryStore.setState({ history: null });
});

describe("useCursorStore move", () => {
    it("starts a step from live at the server's present in whole seconds", () => {
        stepBy(-10_000, SERVER_NOW_MS);

        expect(held().target).toEqual({ kind: "past", atMs: 1796969690000 });
    });

    it("starts a step from a past moment at that moment", () => {
        stepBy(-60_000, SERVER_NOW_MS);

        stepBy(-10_000, SERVER_NOW_MS + 30_000);

        expect(held().target).toEqual({ kind: "past", atMs: 1796969630000 });
    });

    it("returns to live when a step reaches the present", () => {
        stepBy(-10_000, SERVER_NOW_MS);

        stepBy(10_000, SERVER_NOW_MS);

        expect(held().target).toEqual({ kind: "live" });
    });

    it("moves to the start of the history that was read last", () => {
        const history = { historyStartMs: 1796688000000, recordedUntilMs: null, gaps: [] };
        useRecordingHistoryStore.getState().receiveHistory(history, SERVER_NOW_MS);

        held().move({ kind: "start" }, SERVER_NOW_MS);

        expect(held().target).toEqual({ kind: "past", atMs: 1796688060000 });
    });

    it("keeps the answer of the moment a move does not leave", () => {
        goTo("2026-12-11", "08:00:00");
        held().receiveOutcome({ kind: "before-history" }, 0);

        goTo("2026-12-11", "08:00:00");

        expect(held().answer).toBe("before-history");
    });
});

describe("useCursorStore receiveOutcome for a typed time", () => {
    beforeEach(() => {
        goTo("2026-12-11", "08:14:50");
    });

    it("turns the typed time into the instant of the picture answered for it", () => {
        held().receiveOutcome(PICTURE, 0);

        expect(held()).toMatchObject({ target: { kind: "past", atMs: 1796969690000 }, answer: "picture" });
    });

    it.each([
        ["before the history", { kind: "before-history" } as const],
        ["refused for now", REFUSAL],
    ])("leaves the typed time as it is when it is %s", (_name, outcome) => {
        held().receiveOutcome(outcome, 0);

        expect(held().target).toEqual({ kind: "past", localTime: "2026-12-11T08:14:50" });
    });
});

describe("useCursorStore receiveOutcome", () => {
    beforeEach(() => {
        stepBy(-10_000, SERVER_NOW_MS);
    });

    it("holds the picture answered for the moment", () => {
        held().receiveOutcome(PICTURE, 0);

        expect(held().picture).toEqual(PICTURE.picture);
    });

    it("holds how often the moment has been refused", () => {
        held().receiveOutcome(REFUSAL, 3);

        expect(held().refusals).toBe(3);
    });

    it("returns to live for a moment the server holds to be in the future", () => {
        held().receiveOutcome({ kind: "in-the-future" }, 0);

        expect(held().target).toEqual({ kind: "live" });
    });

    it.each([
        ["the picture has come", PICTURE, "picture"],
        ["the moment is before the history", { kind: "before-history" } as const, "before-history"],
        ["the moment is refused for now", REFUSAL, null],
    ])("holds how the moment has been answered when %s", (_name, outcome, answer) => {
        held().receiveOutcome(outcome, 0);

        expect(held().answer).toBe(answer);
    });

    it("forgets the answer when the cursor moves on", () => {
        held().receiveOutcome(PICTURE, 0);

        stepBy(-10_000, SERVER_NOW_MS);

        expect(held().answer).toBeNull();
    });
});

describe("useCursorStore dropPicture", () => {
    beforeEach(() => {
        stepBy(-10_000, SERVER_NOW_MS);
        held().receiveOutcome(PICTURE, 0);
    });

    it("drops the held picture and that the moment was answered with one", () => {
        held().dropPicture();

        expect(held()).toMatchObject({ picture: null, answer: null });
    });

    it("keeps that the moment was answered to be before the history", () => {
        held().receiveOutcome({ kind: "before-history" }, 0);

        held().dropPicture();

        expect(held()).toMatchObject({ picture: null, answer: "before-history" });
    });
});

describe("useCursorStore returnToLive", () => {
    beforeEach(() => {
        stepBy(-10_000, SERVER_NOW_MS);
        held().receiveOutcome(PICTURE, 0);
    });

    it("drops the picture, so that the next step holds the live frame until it is answered", () => {
        held().returnToLive();

        expect(held().picture).toBeNull();
    });

    it("drops the picture as well for a step that reaches the present", () => {
        stepBy(10_000, SERVER_NOW_MS);

        expect(held().picture).toBeNull();
    });

    it("counts the next moment's refusals from 0", () => {
        held().receiveOutcome(REFUSAL, 2);

        stepBy(-10_000, SERVER_NOW_MS);

        expect(held().refusals).toBe(0);
    });
});
