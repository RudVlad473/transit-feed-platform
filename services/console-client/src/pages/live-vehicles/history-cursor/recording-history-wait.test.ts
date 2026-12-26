import { describe, expect, it } from "vitest";

import { calculateHistoryWaitMs } from "./recording-history-wait";

const HISTORY = { kind: "history", history: { historyStartMs: null, recordedUntilMs: null, gaps: [] } } as const;
const REFUSAL = { kind: "try-again", retryAfterMs: 7000 } as const;

describe("calculateHistoryWaitMs", () => {
    it.each([
        ["reads a history again after 60 s in a past view", HISTORY, "past", 60_000],
        ["does not read a history again while live", HISTORY, "live", null],
        ["asks a refusal again after its wait in a past view", REFUSAL, "past", 7000],
        ["asks a refusal again after its wait while live", REFUSAL, "live", 7000],
    ] as const)("%s", (_name, outcome, cursorKind, waitMs) => {
        const wait = calculateHistoryWaitMs(outcome, cursorKind);

        expect(wait).toBe(waitMs);
    });
});
