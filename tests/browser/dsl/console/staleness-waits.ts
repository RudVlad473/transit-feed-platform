/** Stops a wait for the Staleness banner to go up that would never end; longer than the quiet it waits out. */
export const QUIET_TIMEOUT_MS = 90_000;

/** Stops a wait for fresh data, or for the banner to go down, that would never end. */
export const FRESH_TIMEOUT_MS = 30_000;
