/** How the page asks console-server where the recorded history starts and has gaps. */
export const RECORDING_HISTORY_REQUEST = {
    // A relative URL, so the page contacts only its own origin.
    PATH: "/api/v1/recordingHistory",
    // How often it is read again in a past view: a gap that arises later must not stand as a picture.
    REFRESH_INTERVAL_MS: 60_000,
    // The wait before the next try when a refusal names none.
    DEFAULT_RETRY_AFTER_MS: 5000,
} as const;
