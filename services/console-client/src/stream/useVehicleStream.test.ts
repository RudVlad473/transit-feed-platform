import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVehicleStream } from "./useVehicleStream";

// A stand-in for the browser's EventSource: jsdom has none. The hook is driven through its public
// surface (the URL it opens, the events it receives, the snapshot it returns).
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

  it("publishes a received vehicle after the one-second tick", () => {
    const { result } = renderHook(() => useVehicleStream());
    expect(FakeEventSource.instances[0]?.url).toBe("/api/v1/vehicle-positions/stream");

    act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
    expect(result.current).toEqual([]);
    act(() => vi.advanceTimersByTime(1000));

    expect(result.current.map((v) => v.vehicle_number)).toEqual(["01216"]);
  });

  it("drops a message that is not valid JSON, warns, and keeps serving later messages", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { result } = renderHook(() => useVehicleStream());
    const source = FakeEventSource.instances[0];

    act(() => source?.emit("vehicle-position", "{not json"));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");

    act(() => source?.emit("vehicle-position", VALID));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toHaveLength(1);
  });

  it("closes the stream when the component unmounts", () => {
    const { unmount } = renderHook(() => useVehicleStream());
    expect(FakeEventSource.instances[0]?.closed).toBe(false);

    unmount();

    expect(FakeEventSource.instances[0]?.closed).toBe(true);
  });
});
