import { API_ORIGIN } from "@/shared/config";

/** How the page reads console-server's vehicle stream. */
export const VEHICLE_STREAM_SETTINGS = {
    PATH: `${API_ORIGIN}/api/v1/vehiclePositions:stream`,
    TICK_MS: 1000,
    RECONNECT_MS: 3000,
} as const;
