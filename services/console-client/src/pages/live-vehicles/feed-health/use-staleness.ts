import { useEffect, useState } from "react";

import { selectNewestIngestMs, useVehicleStore } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { selectOffsetMs, useServerClockStore } from "../latency/server-clock-store";
import { calculateStaleness, type Staleness } from "./staleness";
import { STALENESS_CLOCK } from "./staleness-clock";

const createClockAtMount = () => {
    const nowMs = Date.now();
    return { pageStartMs: nowMs, nowMs };
};

/**
 * The Feed's Staleness by the server's clock (the browser's until the first sample), read once a second.
 *
 * The page start is held in the browser's clock and moved by the same offset as "now", so a page with no
 * report goes stale also when no clock sample ever arrives.
 */
export const useStaleness = (): Staleness => {
    const newestIngestMs = useVehicleStore(selectNewestIngestMs);
    const offsetMs = useServerClockStore(selectOffsetMs) ?? 0;
    const [clock, setClock] = useState(createClockAtMount);

    useEffect(() => {
        const interval = setInterval(() => {
            const nowMs = Date.now();
            setClock((previous) => ({ ...previous, nowMs }));
        }, STALENESS_CLOCK.TICK_MS);
        return () => {
            clearInterval(interval);
        };
    }, []);

    return calculateStaleness({
        newestIngestMs,
        serverNowMs: clock.nowMs + offsetMs,
        pageStartServerMs: clock.pageStartMs + offsetMs,
        thresholdSeconds: PROJECT_SETTINGS.staleness.threshold_seconds,
    });
};
