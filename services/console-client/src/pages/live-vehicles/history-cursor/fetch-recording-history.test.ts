import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchRecordingHistory } from "./fetch-recording-history";

describe("fetchRecordingHistory", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("asks for console-server's recording history and refuses a cached answer", async () => {
        const requests: unknown[] = [];
        vi.stubGlobal("fetch", (...request: unknown[]) => {
            requests.push(request);
            return Promise.resolve(new Response("{}", { status: 503 }));
        });

        await fetchRecordingHistory();

        expect(requests).toEqual([["http://127.0.0.1:18473/api/v1/recordingHistory", { cache: "no-store" }]]);
    });

    it("answers try again in 5 s when the request does not reach the server", async () => {
        vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));

        const outcome = fetchRecordingHistory();

        await expect(outcome).resolves.toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });
});
