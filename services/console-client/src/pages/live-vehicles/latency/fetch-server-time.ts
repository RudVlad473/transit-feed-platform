import { isNil, isPlainObject } from "es-toolkit";

import type { ServerTime } from "@/shared/api";

import { calculateClockSample, type ClockSample } from "./clock-offset";
import { SERVER_TIME_REQUEST } from "./server-time-request";

const parseServerTimeMs = (body: unknown): number | null => {
    const value = isPlainObject(body) ? (body as Partial<ServerTime>).server_time_ms : null;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
};

/** One reading of console-server's clock; null when it gives none. */
export const fetchServerTime = async (): Promise<ClockSample | null> => {
    try {
        const t0Ms = Date.now();
        const response = await fetch(SERVER_TIME_REQUEST.PATH, { cache: "no-store" });
        if (!response.ok) {
            return null;
        }
        const serverMs = parseServerTimeMs(await response.json());
        const t1Ms = Date.now();
        return isNil(serverMs) ? null : calculateClockSample(t0Ms, serverMs, t1Ms);
    } catch (error) {
        // A TypeError is a request that did not reach the server, a SyntaxError a body that is not JSON.
        if (error instanceof TypeError || error instanceof SyntaxError) {
            return null;
        }
        throw error;
    }
};
