/** Where the page reads console-server's vehicle stream and how often it hands the messages to the store. */
export const VEHICLE_STREAM_SETTINGS = {
    // A relative URL, so the page contacts only its own origin.
    PATH: "/api/v1/vehicle-positions/stream",
    TICK_MS: 1000,
} as const;
