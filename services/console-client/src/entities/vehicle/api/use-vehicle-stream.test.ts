import { once } from "node:events";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

// eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest runs without globals here, so nothing else unmounts.
import { act, cleanup, renderHook } from "@testing-library/react";
import { EventSource } from "eventsource";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    selectArrivalsMs,
    selectHaltRings,
    selectNewestEventSeconds,
    selectSnapshotAtMs,
    selectTrails,
} from "../model/vehicle-selectors";
import { useVehicleStore } from "../model/vehicle-store";
import { useVehicleStream } from "./use-vehicle-stream";

const held = () => useVehicleStore.getState();
const heldVehicles = () => [...held().latest.values()];

/*
 * A stand-in for the browser's EventSource: jsdom has none. The hook is driven through its public
 * surface (the URL it opens, the events it receives, what it leaves in the store).
 */
class FakeEventSource {
    static instances: FakeEventSource[] = [];
    readonly url: string;
    closed = false;
    private listeners = new Map<string, ((event: Event) => void)[]>();

    constructor(url: string) {
        this.url = url;
        FakeEventSource.instances.push(this);
    }

    addEventListener(name: string, listener: (event: Event) => void): void {
        this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
    }

    close(): void {
        this.closed = true;
    }

    emit(name: string, data: string | null): void {
        for (const listener of this.listeners.get(name) ?? []) {
            listener(new MessageEvent(name, { data }));
        }
    }
}

// 2026-11-25T10:00:00Z, :01 and :02 in epoch milliseconds, three steps of about 11 m northward.
const BACKLOG_OF_THREE =
    '{"vehicles":[{"operator_id":"0055","vehicle_number":"01216","mode":"tram","ingest_time_ms":1795600802000,' +
    '"points":[[1795600800000,60.1699,24.9384],[1795600801000,60.17,24.9384],[1795600802000,60.1701,24.9384]]}],' +
    '"halts":[]}';

const VALID =
    '{"operator_id":"0055","vehicle_number":"01216","mode":"tram","latitude":60.1699,' +
    '"longitude":24.9384,"event_time":"2026-11-25T10:00:00Z","ingest_time":"2026-11-25T10:00:01Z"}';

// An arrival of that Vehicle at the last point of BACKLOG_OF_THREE.
const ARRIVAL =
    '{"operator_id":"0055","vehicle_number":"01216","mode":"tram","halted":true,' +
    '"event_time":"2026-11-25T10:00:02Z","latitude":60.1701,"longitude":24.9384}';

const ARRIVAL_RING = {
    key: "0055/01216",
    mode: "tram",
    position: [24.9384, 60.1701],
    startSeconds: 2,
    endSeconds: 1e9,
};

// Vitest's jsdom environment puts its JSDOM instance here; reconfigure moves the page to another origin.
declare const jsdom: { reconfigure: (settings: { url: string }) => void };

let opened: EventSource[] = [];

// The package's real client; the subclass only keeps a handle on each instance the hook opens.
class RecordedEventSource extends EventSource {
    constructor(url: string | URL) {
        super(url);
        opened.push(this);
    }
}

let server: Server;

// An event name the hook does not listen for, sent after a case's own events.
const END_OF_SEND = "end-of-send";

/** Mounts the hook against the test server and returns once its stream is open. */
const mountHook = async () => {
    const requested = once(server, "request") as Promise<[IncomingMessage, ServerResponse]>;
    const { unmount } = renderHook(useVehicleStream);
    const [request, response] = await requested;
    const source = opened[0];
    if (!source) {
        throw new Error("the hook opened no EventSource");
    }
    const open = new Promise<void>((resolve, reject) => {
        source.addEventListener(
            "open",
            () => {
                resolve();
            },
            { once: true },
        );
        source.addEventListener(
            "error",
            (event) => {
                reject(new Error(event.message));
            },
            { once: true },
        );
    });
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.flushHeaders();
    await open;

    /** Writes the events to the stream and returns once the hook's listeners have had all of them. */
    const send = async (...events: [name: string, data: string][]): Promise<void> => {
        const delivered = new Promise<void>((resolve) => {
            source.addEventListener(
                END_OF_SEND,
                () => {
                    resolve();
                },
                { once: true },
            );
        });
        const sent: typeof events = [...events, [END_OF_SEND, "-"]];
        response.write(sent.map(([name, data]) => `event: ${name}\ndata: ${data}\n\n`).join(""));
        await delivered;
    };

    return { requestedPath: request.url, send, unmount };
};

describe("useVehicleStream over a real stream", () => {
    beforeEach(async () => {
        // Only what the hook reads: the socket and the SSE client keep their real timers.
        vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
        opened = [];
        server = createServer();
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
        const { port } = server.address() as AddressInfo;
        jsdom.reconfigure({ url: `http://127.0.0.1:${String(port)}/` });
        vi.stubGlobal("EventSource", RecordedEventSource);
    });

    afterEach(async () => {
        cleanup();
        // The store lives as long as the module, so each case hands it back empty.
        act(() => {
            useVehicleStore.setState(useVehicleStore.getInitialState(), true);
        });
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        server.closeAllConnections();
        server.close();
        await once(server, "close");
    });

    it("opens the stream at the page's own origin", async () => {
        const stream = await mountHook();

        expect(stream.requestedPath).toBe("/api/v1/vehicle-positions/stream");
    });

    it("publishes a received vehicle at the one-second tick", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-position", VALID]);
        expect(heldVehicles()).toEqual([]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });
});

describe("useVehicleStream", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        FakeEventSource.instances = [];
        vi.stubGlobal("EventSource", FakeEventSource);
    });

    afterEach(() => {
        // The store lives as long as the module, so each case hands it back empty.
        act(() => {
            useVehicleStore.setState(useVehicleStore.getInitialState(), true);
        });
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("starts with no vehicles, no trails and no newest event time", () => {
        renderHook(useVehicleStream);

        expect(heldVehicles()).toEqual([]);
        expect(selectTrails(held())).toEqual([]);
        expect(selectNewestEventSeconds(held())).toBeNull();
    });

    it("publishes the trail of a vehicle with the time it was taken, for the map's playhead", () => {
        vi.setSystemTime(new Date("2026-11-25T12:00:00Z"));
        renderHook(useVehicleStream);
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

        expect(selectTrails(held())).toEqual([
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
        expect(selectNewestEventSeconds(held())).toBe(4);
        expect(selectSnapshotAtMs(held())).toBe(Date.parse("2026-11-25T12:00:01Z"));
    });

    it("drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own", () => {
        renderHook(useVehicleStream);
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

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["09999"]);
    });

    it("carries the performance.now() of each live message of a batch in the snapshot", () => {
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1400);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID.replace("10:00:00Z", "10:00:01Z")));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectArrivalsMs(held())).toEqual([1000, 1400]);
    });

    it("gives each batch only its own arrival times", () => {
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2500);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID.replace("10:00:00Z", "10:00:01Z")));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectArrivalsMs(held())).toEqual([2500]);
        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("gives a batch no arrival time of a message that a backlog discarded", () => {
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2500);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID.replace("10:00:00Z", "10:00:03Z")));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectArrivalsMs(held())).toEqual([2500]);
    });

    it("warns once and applies nothing when a position event carries no text data", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", null));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("rejected: event carried no text data");
        expect(heldVehicles()).toEqual([]);
    });

    it("gives the backlog event's snapshot no arrival times", () => {
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        expect(selectArrivalsMs(held())).toEqual([]);
    });

    it("warns once, naming the reason, when a message is not valid JSON", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", "{not json"));

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");
    });

    it("publishes the message that follows one that is not valid JSON", () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", "{not json"));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("shows the trail of a backlog event at once, with no timer advanced", () => {
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        expect(selectTrails(held())).toEqual([
            {
                key: "0055/01216",
                mode: "tram",
                path: [
                    [24.9384, 60.1699],
                    [24.9384, 60.17],
                    [24.9384, 60.1701],
                ],
                eventSeconds: [0, 1, 2],
            },
        ]);
        expect(selectNewestEventSeconds(held())).toBe(2);
    });

    it("adds a live message later than the backlog to the backlog's trail at the tick", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-position",
                VALID.replace("10:00:00Z", "10:00:03Z").replace("10:00:01Z", "10:00:04Z").replace("60.1699", "60.1702"),
            ),
        );
        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2, 3]]);
    });

    it("warns once, naming the reason, when a backlog event is not valid JSON", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", "{not json"));

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");
    });

    it("publishes a live message that follows a backlog event that is not valid JSON", () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", "{not json"));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("warns once and applies nothing when a backlog event carries no text data", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", null));

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("rejected: event carried no text data");
        expect(selectTrails(held())).toEqual([]);
    });

    it("replaces the trail with the points of a second backlog of older points", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-backlog",
                '{"vehicles":[{"operator_id":"0055","vehicle_number":"01216","mode":"tram","ingest_time_ms":1795600802000,' +
                    '"points":[[1795600801000,60.17,24.9384],[1795600802000,60.1701,24.9384]]}],"halts":[]}',
            ),
        );

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[1, 2]]);
    });

    it("clears the map when the second backlog has no vehicles", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", '{"vehicles":[],"halts":[]}'));

        expect(heldVehicles()).toEqual([]);
        expect(selectTrails(held())).toEqual([]);
    });

    it("discards a live message that was received before a backlog and not yet ticked", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID.replace("01216", "09999")));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("changes nothing when a backlog does not parse", () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", "{not json"));

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2]]);
    });

    it("keeps the waiting messages when a backlog does not parse", () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-position",
                VALID.replace("10:00:00Z", "10:00:03Z").replace("10:00:01Z", "10:00:04Z").replace("60.1699", "60.1702"),
            ),
        );

        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", "{not json"));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2, 3]]);
    });

    it("draws the ring of a halt event at the tick although no position arrived in that second", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", ARRIVAL));
        expect(selectHaltRings(held())).toEqual([]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("draws the rings of the halts a backlog lists at once", () => {
        renderHook(useVehicleStream);

        act(() =>
            FakeEventSource.instances[0]?.emit(
                "vehicle-backlog",
                BACKLOG_OF_THREE.replace('"halts":[]', `"halts":[${ARRIVAL}]`),
            ),
        );

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("discards a halt event that was received before a backlog and not yet ticked", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", ARRIVAL));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([]);
    });

    it.each([
        ["is not valid JSON", "{not json", "not valid JSON"],
        ["carries no text data", null, "event carried no text data"],
    ])("warns once and draws the next halt when a halt event %s", (_name, data, reason) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", data));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", ARRIVAL));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain(reason);
        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("publishes the vehicle that follows a position message whose JSON is null", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", "null"));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-position", VALID));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("draws the halt that follows a halt message whose JSON is null", () => {
        renderHook(useVehicleStream);
        act(() => FakeEventSource.instances[0]?.emit("vehicle-backlog", BACKLOG_OF_THREE));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", "null"));
        act(() => FakeEventSource.instances[0]?.emit("vehicle-halt", ARRIVAL));

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("closes the stream when the component unmounts", () => {
        const { unmount } = renderHook(useVehicleStream);
        expect(FakeEventSource.instances[0]?.closed).toBe(false);

        unmount();

        expect(FakeEventSource.instances[0]?.closed).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
    });
});
