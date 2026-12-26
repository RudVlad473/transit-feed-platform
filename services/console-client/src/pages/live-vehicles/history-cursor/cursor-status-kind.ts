/** What the page shows for the time cursor. */
export const CURSOR_STATUS = {
    LIVE: "live",
    /** A past moment nothing has been answered for yet. */
    LOADING: "loading",
    /** A past moment that was refused and is asked again. */
    WAITING: "waiting",
    /** A past moment whose picture has come. */
    SHOWN: "shown",
    /** A moment in a Recording gap. */
    GAP: "gap",
    /** A refused moment after the newest recording, too old to be on its way. */
    UNRECORDED: "unrecorded",
    BEFORE_HISTORY: "before-history",
} as const;
