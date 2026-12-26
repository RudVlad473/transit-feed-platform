import { describe, expect, it } from "vitest";

import { parseRecordingHistoryResponse } from "./parse-recording-history-response";

const answer = (body: unknown): Response => new Response(JSON.stringify(body));

const GAPS = [{ start_time: "2026-12-09T00:10:00Z", end_time: "2026-12-09T02:40:00Z" }];

describe("parseRecordingHistoryResponse of a 200", () => {
    it("gives the history's start, newest moment and gaps in milliseconds", async () => {
        const response = answer({
            history_start: "2026-12-05T12:32:07.250Z",
            recorded_until: "2026-12-12T12:32:00Z",
            gaps: GAPS,
        });

        const outcome = await parseRecordingHistoryResponse(response);

        expect(outcome).toEqual({
            kind: "history",
            history: {
                historyStartMs: 1796473927250,
                recordedUntilMs: 1797078720000,
                gaps: [{ startMs: 1796775000000, endMs: 1796784000000 }],
            },
        });
    });

    it("gives no start and no newest moment when nothing is recorded", async () => {
        const response = answer({ history_start: null, recorded_until: null, gaps: [] });

        const outcome = await parseRecordingHistoryResponse(response);

        expect(outcome).toEqual({
            kind: "history",
            history: { historyStartMs: null, recordedUntilMs: null, gaps: [] },
        });
    });

    it("leaves out a gap with an unreadable time", async () => {
        const response = answer({
            history_start: null,
            recorded_until: null,
            gaps: [
                { start_time: "yesterday", end_time: "2026-12-09T02:40:00Z" },
                { start_time: "2026-12-09T00:10:00Z" },
                null,
                ...GAPS,
            ],
        });

        const outcome = await parseRecordingHistoryResponse(response);

        expect(outcome).toEqual({
            kind: "history",
            history: {
                historyStartMs: null,
                recordedUntilMs: null,
                gaps: [{ startMs: 1796775000000, endMs: 1796784000000 }],
            },
        });
    });
});

describe("parseRecordingHistoryResponse of an answer without a history", () => {
    it.each([
        ["a 503 with Retry-After 7", new Response(null, { status: 503, headers: { "Retry-After": "7" } }), 7000],
        ["a 503 without Retry-After", new Response(null, { status: 503 }), 5000],
        ["a 200 that is not JSON", new Response("<html></html>"), 5000],
        ["a 200 that is JSON null", new Response("null"), 5000],
        ["a 200 without gaps", new Response('{"history_start":null}'), 5000],
        ["a 200 with an unreadable start", new Response('{"history_start":"soon","gaps":[]}'), 5000],
        ["a 200 with a start that is not text", new Response('{"history_start":2026,"gaps":[]}'), 5000],
        ["a 503 that carries a history", new Response('{"history_start":null,"gaps":[]}', { status: 503 }), 5000],
    ])("asks again for %s", async (_name, response, retryAfterMs) => {
        const outcome = await parseRecordingHistoryResponse(response);

        expect(outcome).toEqual({ kind: "try-again", retryAfterMs });
    });
});
