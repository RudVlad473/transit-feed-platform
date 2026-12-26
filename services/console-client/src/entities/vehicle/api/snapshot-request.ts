/** How the page asks console-server for the picture of a past moment. */
export const SNAPSHOT_REQUEST = {
    // A relative URL, so the page contacts only its own origin.
    PATH: "/api/v1/snapshots:lookup",
    // The wait before the next try when a refusal names none; the server's own refusals name 5 s.
    DEFAULT_RETRY_AFTER_MS: 5000,
} as const;
