import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchSnapshot } from "./fetch-snapshot";

describe("fetchSnapshot", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("answers try again in 5 s when the request does not reach the server", async () => {
        vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));

        const outcome = fetchSnapshot({ atMs: Date.parse("2026-12-11T08:15:00+02:00") });

        await expect(outcome).resolves.toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });
});
