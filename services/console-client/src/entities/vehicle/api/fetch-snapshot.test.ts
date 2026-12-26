import { describe, expect, it } from "vitest";

import { fetchSnapshot } from "./fetch-snapshot";

describe("fetchSnapshot", () => {
    /*
     * Node's fetch refuses the relative URL with the TypeError a request that never reached the server also throws,
     * so the request fails for real.
     */
    it("answers try again in 5 s when the request cannot be made", async () => {
        const outcome = fetchSnapshot({ atMs: Date.parse("2026-12-11T08:15:00+02:00") });

        await expect(outcome).resolves.toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });
});
