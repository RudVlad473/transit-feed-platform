import { isNil } from "es-toolkit";

import { createPastPicture } from "../model/past-picture";
import { SNAPSHOT_OUTCOME, type SnapshotOutcome } from "./snapshot-outcome";
import { SNAPSHOT_REQUEST } from "./snapshot-request";

/** The wait a `Retry-After` header of whole seconds names, or the default without one. */
const parseRetryAfterMs = (header: string | null): number => {
    const seconds = Number(header);
    return Number.isInteger(seconds) && seconds > 0 ? seconds * 1000 : SNAPSHOT_REQUEST.DEFAULT_RETRY_AFTER_MS;
};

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
        retryAfterMs: parseRetryAfterMs(response.headers.get("Retry-After")),
    };
};
