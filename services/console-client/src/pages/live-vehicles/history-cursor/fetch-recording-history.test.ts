import { describe, expect, it } from "vitest";

import { fetchRecordingHistory } from "./fetch-recording-history";

describe("fetchRecordingHistory", () => {
    /*
     * Node's fetch refuses the relative URL with the TypeError a request that never reached the server also throws,
     * so the request fails for real.
     */
    it("answers try again in 5 s when the request cannot be made", async () => {
        const outcome = fetchRecordingHistory();

        await expect(outcome).resolves.toEqual({ kind: "try-again", retryAfterMs: 5000 });
    });
});
