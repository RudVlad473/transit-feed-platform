import { isNil } from "es-toolkit";
import { describe, expect, it } from "vitest";

import { parseSnapshotResponse } from "./parse-snapshot-response";

const SNAPSHOT = '{"at":"2026-12-11T06:15:00Z","vehicles":[],"halts":[],"ended_halts":[]}';

describe("parseSnapshotResponse", () => {
    it("gives the picture of the Snapshot's moment for a 200", async () => {
        const response = new Response(SNAPSHOT, { status: 200 });

        const outcome = await parseSnapshotResponse(response);

        expect(outcome).toEqual({
            kind: "picture",
            picture: { atMs: 1796969700000, trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 },
        });
    });

    it.each([
        { status: 404, kind: "before-history", of: "a moment before the history" },
        { status: 400, kind: "in-the-future", of: "a moment in the future" },
    ])("gives $kind for a $status, the answer for $of", async ({ status, kind }) => {
        const response = new Response(null, { status });

        const outcome = await parseSnapshotResponse(response);

        expect(outcome).toEqual({ kind });
    });

    it.each([
        { status: 503, header: "7", retryAfterMs: 7000 },
        { status: 503, header: undefined, retryAfterMs: 5000 },
        { status: 429, header: undefined, retryAfterMs: 5000 },
        { status: 502, header: undefined, retryAfterMs: 5000 },
        { status: 503, header: "Fri, 11 Dec 2026 06:15:00 GMT", retryAfterMs: 5000 },
    ])(
        "asks again after $retryAfterMs ms for a $status with Retry-After $header",
        async ({ status, header, retryAfterMs }) => {
            const headers: Record<string, string> = isNil(header) ? {} : { "Retry-After": header };
            const response = new Response(null, { status, headers });

            const outcome = await parseSnapshotResponse(response);

            expect(outcome).toEqual({ kind: "try-again", retryAfterMs });
        },
    );

    it.each([
        { body: "<html></html>", what: "a page" },
        { body: '{"vehicles":[],"halts":[]}', what: "a frame with no moment" },
        { body: '{"at":"yesterday","vehicles":[],"halts":[]}', what: "a moment that is no instant" },
        { body: '{"at":"2026-12-11T06:15:00Z","halts":[]}', what: "no vehicles list" },
        { body: '{"at":2026,"vehicles":[],"halts":[]}', what: "a moment that is not text" },
    ])("asks again after 5000 ms for a 200 whose body is $what", async ({ body }) => {
        const response = new Response(body, { status: 200 });

        const outcome = await parseSnapshotResponse(response);

        expect(outcome).toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });

    it("asks again for a 503 that carries a Snapshot", async () => {
        const response = new Response(SNAPSHOT, { status: 503 });

        const outcome = await parseSnapshotResponse(response);

        expect(outcome).toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });
});
