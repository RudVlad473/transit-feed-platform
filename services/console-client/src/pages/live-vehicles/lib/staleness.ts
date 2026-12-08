import { isNil } from "es-toolkit";

import { FEED_STATE, type FeedState } from "./feed-state";

export type Staleness = {
    readonly kind: FeedState;
    readonly isStale: boolean;
    readonly labelSeconds: number;
};

export type StalenessInput = {
    /** The newest Ingest time of the held Position reports; null before any. */
    readonly newestIngestMs: number | null;
    readonly serverNowMs: number;
    /** When the page started, by the server's clock: what a page with no report yet is measured from. */
    readonly pageStartServerMs: number;
    readonly thresholdSeconds: number;
};

/** Stale means more than the threshold; the label's seconds are rounded down and never negative. */
export const calculateStaleness = ({
    newestIngestMs,
    serverNowMs,
    pageStartServerMs,
    thresholdSeconds,
}: StalenessInput): Staleness => {
    const seconds = (serverNowMs - (newestIngestMs ?? pageStartServerMs)) / 1000;
    return {
        kind: isNil(newestIngestMs) ? FEED_STATE.NO_DATA : FEED_STATE.REPORTING,
        isStale: seconds > thresholdSeconds,
        labelSeconds: Math.max(0, Math.floor(seconds)),
    };
};
