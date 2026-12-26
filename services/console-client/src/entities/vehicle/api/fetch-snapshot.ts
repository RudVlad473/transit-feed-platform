import { parseSnapshotResponse } from "./parse-snapshot-response";
import type { PastMoment } from "./past-moment";
import { SNAPSHOT_OUTCOME, type SnapshotOutcome } from "./snapshot-outcome";
import { SNAPSHOT_REQUEST } from "./snapshot-request";

/** Asks console-server for the picture at a past moment; an expected failure is part of the outcome. */
export const fetchSnapshot = async (moment: PastMoment): Promise<SnapshotOutcome> => {
    const query = new URLSearchParams("atMs" in moment ? { at: new Date(moment.atMs).toISOString() } : {});
    try {
        const response = await fetch(`${SNAPSHOT_REQUEST.PATH}?${query.toString()}`, { cache: "no-store" });
        return await parseSnapshotResponse(response);
    } catch (error) {
        // A TypeError is a request that did not reach the server, or an answer cut off on the way.
        if (error instanceof TypeError) {
            return { kind: SNAPSHOT_OUTCOME.TRY_AGAIN, retryAfterMs: SNAPSHOT_REQUEST.DEFAULT_RETRY_AFTER_MS };
        }
        throw error;
    }
};
