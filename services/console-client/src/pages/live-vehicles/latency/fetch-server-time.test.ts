import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchServerTime } from "./fetch-server-time";

// The answers are real Response objects, so the status and JSON handling that run are the platform's own.
const answerWith = (body: string, status = 200): void => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(body, { status })));
};

describe("fetchServerTime", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("returns a sample timed by the browser's clock before and after the answer", async () => {
        answerWith('{"server_time_ms":5500}');
        vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1200);

        const sample = await fetchServerTime();

        expect(sample).toEqual({ offsetMs: 4400, roundTripMs: 200 });
    });

    it("asks for console-server's clock and refuses a cached answer", async () => {
        const requests: unknown[] = [];
        vi.stubGlobal("fetch", (...request: unknown[]) => {
            requests.push(request);
            return Promise.resolve(new Response('{"server_time_ms":5500}'));
        });

        await fetchServerTime();

        expect(requests).toEqual([["http://127.0.0.1:18473/api/v1/serverTime", { cache: "no-store" }]]);
    });

    it.each([
        ["is not ok", '{"server_time_ms":5500}', 503],
        ["is not JSON", "<html></html>", 200],
        ["is JSON null", "null", 200],
        ["lacks server_time_ms", "{}", 200],
        ["has a text server_time_ms", '{"server_time_ms":"5500"}', 200],
        ["has an infinite server_time_ms", '{"server_time_ms":1e999}', 200],
    ])("returns null when the answer %s", async (_name, body, status) => {
        answerWith(body, status);

        const sample = await fetchServerTime();

        expect(sample).toBeNull();
    });

    it("returns null when the request does not reach the server", async () => {
        vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));

        const sample = await fetchServerTime();

        expect(sample).toBeNull();
    });

    it("rethrows an error it does not expect", async () => {
        vi.stubGlobal("fetch", () => Promise.reject(new RangeError("unexpected")));

        const sample = fetchServerTime();

        await expect(sample).rejects.toThrow(RangeError);
    });
});
