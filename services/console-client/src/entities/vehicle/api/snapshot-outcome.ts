import type { PastPicture } from "../model/past-picture";

/** What a lookup of a past moment ends in. */
export const SNAPSHOT_OUTCOME = {
    PICTURE: "picture",
    BEFORE_HISTORY: "before-history",
    /** The server's clock puts the moment in the future. */
    IN_THE_FUTURE: "in-the-future",
    /** No picture yet: the same moment may be asked again. */
    TRY_AGAIN: "try-again",
} as const;

export type SnapshotOutcome =
    | { readonly kind: typeof SNAPSHOT_OUTCOME.PICTURE; readonly picture: PastPicture }
    | { readonly kind: typeof SNAPSHOT_OUTCOME.BEFORE_HISTORY }
    | { readonly kind: typeof SNAPSHOT_OUTCOME.IN_THE_FUTURE }
    | { readonly kind: typeof SNAPSHOT_OUTCOME.TRY_AGAIN; readonly retryAfterMs: number };
