import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVehicleStream } from "./use-vehicle-stream";

/*
 * A stand-in for the browser's EventSource: jsdom has none. The hook is driven through its public
 * surface (the URL it opens, the events it receives, the snapshot it returns).
 */
class FakeEventSource {
    static instances: FakeEventSource[] = [];
    closed = false;
    private listeners = new Map<string, ((event: Event) => void)[]>();

    constructor(readonly url: string) {
        FakeEventSource.instances.push(this);
    }

    addEventListener(name: string, listener: (event: Event) => void): void {
        this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
    }

    close(): void {
        this.closed = true;
    }

    emit(name: string, data: string): void {
        for (const listener of this.listeners.get(name) ?? []) {
            listener(new MessageEvent(name, { data }));
        }
    }
}

const VALID =
    '{"operator_id":"0055","vehicle_number":"01216","mode":"tram","latitude":60.1699,' +
    '"longitude":24.9384,"event_time":"2026-11-25T10:00:00Z","ingest_time":"2026-11-25T10:00:01Z"}';

describe("useVehicleStream", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        FakeEventSource.instances = [];
        vi.stubGlobal("EventSource", FakeEventSource);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("opens the stream at the page's own origin", () => {
        renderHook(() => useVehicleStream());

        expect(FakeEventSource.instances[0]?.url).toBe("/api/v1/vehicle-positions/stream");
    });

    it("starts with no vehicles, no trails and no newest event time", () => {
        const { result } = renderHook(() => useVehicleStream());

        expect(result.current.vehicles).toEqual([]);
        expect(result.current.trails).toEqual([]);
        expect(result.current.newestEventSeconds).toBeNull();
    });

    it("publishes a received vehicle at the one-second tick", () => {
        const { result } = renderHook(() => useVehicleStream());
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        expect(result.current.vehicles).toEqual([]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(result.current.vehicles.map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("publishes the trail of a vehicle with the time it was taken, for the map's playhead", () => {
        vi.setSystemTime(new Date("2026-11-25T12:00:00Z"));
        const { result } = renderHook(() => useVehicleStream());
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-position",
                VALID.replace("10:00:00Z", "10:00:04Z").replace("24.9384", "24.94"),
            ),
        );

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(result.current.trails).toEqual([
            {
                key: "0055/01216",
                mode: "tram",
                path: [
                    [24.9384, 60.1699],
                    [24.94, 60.1699],
                ],
                eventSeconds: [0, 4],
            },
        ]);
        expect(result.current.newestEventSeconds).toBe(4);
        expect(result.current.takenAtMs).toBe(Date.parse("2026-11-25T12:00:01Z"));
    });

    it("drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own", () => {
        const { result } = renderHook(() => useVehicleStream());
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-position",
                VALID.replace("01216", "09999").replace("10:00:00Z", "10:03:02Z").replace("10:00:01Z", "10:03:02Z"),
            ),
        );

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(result.current.vehicles.map((v) => v.vehicle_number)).toEqual(["09999"]);
    });

    it("warns once, naming the reason, when a message is not valid JSON", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(() => useVehicleStream());

        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", "{not json"));

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");
    });

    it("publishes the message that follows one that is not valid JSON", () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const { result } = renderHook(() => useVehicleStream());
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", "{not json"));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(result.current.vehicles).toHaveLength(1);
    });

    it("closes the stream when the component unmounts", () => {
        const { unmount } = renderHook(() => useVehicleStream());
        expect(FakeEventSource.instances[0]?.closed).toBe(false);

        unmount();

        expect(FakeEventSource.instances[0]?.closed).toBe(true);
    });
});
