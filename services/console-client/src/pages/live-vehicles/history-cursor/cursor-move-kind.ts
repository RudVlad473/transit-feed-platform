/** The ways the time cursor is moved. */
export const CURSOR_MOVE = {
    /** By a length of time, from the moment it is at. */
    STEP: "step",
    /** To an instant, as a drag along the track or a button that names one does. */
    TO: "to",
    /** To a day and time as typed. */
    LOCAL_TIME: "local-time",
    /** To the start of the history. */
    START: "start",
    LIVE: "live",
} as const;
