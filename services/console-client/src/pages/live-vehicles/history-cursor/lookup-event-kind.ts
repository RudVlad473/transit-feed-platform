/** What can happen to the schedule of lookups. */
export const LOOKUP_EVENT_KIND = {
    /** The cursor moved. */
    SELECTED: "selected",
    /** A time the schedule asked to be woken at has come. */
    ELAPSED: "elapsed",
    /** The lookup under way ended. */
    ANSWERED: "answered",
} as const;
