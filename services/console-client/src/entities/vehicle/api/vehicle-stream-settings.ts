/** How the page reads console-server's vehicle stream. */
export const VEHICLE_STREAM_SETTINGS = {
    // A relative URL, so the page contacts only its own origin.
    PATH: "/api/v1/vehicle-positions/stream",
    TICK_MS: 1000,
    RECONNECT_MS: 3000,
} as const;
