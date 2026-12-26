import type { PastMoment } from "./past-moment";
import { SNAPSHOT_REQUEST } from "./snapshot-request";

/** The relative URL of the lookup of a past moment. */
export const createSnapshotUrl = (moment: PastMoment): string => {
    const query = new URLSearchParams(
        "atMs" in moment ? { at: new Date(moment.atMs).toISOString() } : { local_time: moment.localTime },
    );
    return `${SNAPSHOT_REQUEST.PATH}?${query.toString()}`;
};
