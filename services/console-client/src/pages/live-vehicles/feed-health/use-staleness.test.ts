// eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest runs without globals here, so nothing else unmounts.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVehicleStore } from "@/entities/vehicle";

import { useServerClockStore } from "../latency/server-clock-store";
import { useStaleness } from "./use-staleness";

const report = (ingestTime: string) => ({
    operator_id: "0055",
    vehicle_number: "01216",
    mode: "tram",
    latitude: 60.1699,
    longitude: 24.9384,
    event_time: ingestTime,
    ingest_time: ingestTime,
});

describe("useStaleness", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-07T18:00:00Z"));
    });

    afterEach(() => {
        cleanup();
        useVehicleStore.setState(useVehicleStore.getInitialState());
        useServerClockStore.setState(useServerClockStore.getInitialState());
        vi.useRealTimers();
    });

    it("measures Staleness by the server's clock, a minute ahead of the browser's, as time passes", () => {
        useServerClockStore.getState().receiveClockSample({ offsetMs: 60_000, roundTripMs: 10 }, Date.now());
        useVehicleStore.getState().receiveReports([report("2026-12-07T18:01:00Z")], 0);
        const { result } = renderHook(useStaleness);

        act(() => {
            vi.advanceTimersByTime(11_000);
        });

        expect(result.current).toEqual({ kind: "reporting", isStale: true, labelSeconds: 11 });
    });

    it("leaves no timer running once it is unmounted", () => {
        const { unmount } = renderHook(useStaleness);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });

    it.each([
        { name: "not stale 10 s after the page started", milliseconds: 10_000, isStale: false, labelSeconds: 10 },
        { name: "stale 11 s after it", milliseconds: 11_000, isStale: true, labelSeconds: 11 },
    ])("is $name when no report has arrived", ({ milliseconds, isStale, labelSeconds }) => {
        useServerClockStore.getState().receiveClockSample({ offsetMs: 60_000, roundTripMs: 10 }, Date.now());
        const { result } = renderHook(useStaleness);

        act(() => {
            vi.advanceTimersByTime(milliseconds);
        });

        expect(result.current).toEqual({ kind: "no-data", isStale, labelSeconds });
    });
});
