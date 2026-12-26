import { isNil } from "es-toolkit";

import { parseRetryAfterMs } from "@/shared/api";

import { createPastPicture } from "../model/past-picture";
import { SNAPSHOT_OUTCOME, type SnapshotOutcome } from "./snapshot-outcome";
import { SNAPSHOT_REQUEST } from "./snapshot-request";

/**
 * Reads the answer to a lookup of a past moment. Every answer that neither gives the picture nor refuses the moment
 * for good is one to ask again.
 */
export const parseSnapshotResponse = async (response: Response): Promise<SnapshotOutcome> => {
    if (response.status === 404) {
        return { kind: SNAPSHOT_OUTCOME.BEFORE_HISTORY };
    }
    if (response.status === 400) {
        return { kind: SNAPSHOT_OUTCOME.IN_THE_FUTURE };
    }
    if (response.ok) {
        const picture = createPastPicture(await response.text());
        if (!isNil(picture)) {
            return { kind: SNAPSHOT_OUTCOME.PICTURE, picture };
        }
    }
    return {
        kind: SNAPSHOT_OUTCOME.TRY_AGAIN,
        retryAfterMs: parseRetryAfterMs(response.headers.get("Retry-After"), SNAPSHOT_REQUEST.DEFAULT_RETRY_AFTER_MS),
    };
};
