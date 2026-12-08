/** How the page reads the server's clock (04-RESEARCH Pattern 4). */
export const CLOCK_SYNC = {
    FIRST_SAMPLES: 5,
    INTERVAL_MS: 60_000,
    /** A sample older than this is dropped, so a drifting clock is not held to one lucky early answer. */
    WINDOW_MS: 300_000,
} as const;
