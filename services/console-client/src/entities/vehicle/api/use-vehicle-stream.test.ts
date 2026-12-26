import { once } from "node:events";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

// eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest runs without globals here, so nothing else unmounts.
import { act, cleanup, renderHook } from "@testing-library/react";
import { isNil } from "es-toolkit";
import { EventSource } from "eventsource";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    selectHaltRings,
    selectNewestEventSeconds,
    selectReceivedAtMs,
    selectSnapshotAtMs,
    selectTrails,
} from "../model/vehicle-selectors";
import { useVehicleStore } from "../model/vehicle-store";
import { useVehicleStream } from "./use-vehicle-stream";

const held = () => useVehicleStore.getState();
const heldVehicles = () => [...held().latest.values()];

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

let server: Server;
let serverOrigin: string;
let opened: RecordedEventSource[] = [];

/*
 * jsdom has no EventSource. This is the package's real client; the subclass keeps a handle on each one and the URL it
 * was asked for, whose server is fixed at build time, and sends the request to the test server instead.
 */
class RecordedEventSource extends EventSource {
    readonly requestedUrl: string;

    constructor(url: string | URL) {
        super(new URL(new URL(url).pathname, serverOrigin));
        this.requestedUrl = String(url);
        opened.push(this);
    }
}

// An event name the hook does not listen for, sent after a case's own events.
const END_OF_SEND = "end-of-send";

const mountUnanswered = async () => {
    const requested = once(server, "request") as Promise<[IncomingMessage, ServerResponse]>;
    const { unmount } = renderHook(useVehicleStream);
    const [, response] = await requested;
    const source = opened[0];
    if (!source) {
        throw new Error("the hook opened no EventSource");
    }
    return { response, source, unmount };
};

/** Mounts the hook against the test server and returns once its stream is open. */
const mountHook = async () => {
    const { response, source, unmount } = await mountUnanswered();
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

    /** A server cannot send an event with no text, so null is dispatched on the client itself. */
    const deliver = async (name: string, data: string | null): Promise<void> => {
        if (isNil(data)) {
            source.dispatchEvent(new MessageEvent(name, { data }));
            return;
        }
        await send([name, data]);
    };

    return { requestedUrl: source.requestedUrl, response, source, send, deliver, unmount };
};

/** Mounts the hook against a server that refuses its stream, as a proxy with no backend does. */
const mountRefused = async () => {
    const { response, source, unmount } = await mountUnanswered();
    const failed = once(source, "error");
    response.writeHead(502);
    response.end();
    await failed;
    return { unmount };
};

describe("useVehicleStream", () => {
    beforeEach(async () => {
        // The SSE client's wait before its own retry runs on these fake timers too.
        vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
        opened = [];
        server = createServer();
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
        const { port } = server.address() as AddressInfo;
        serverOrigin = `http://127.0.0.1:${String(port)}`;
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

    it("opens the stream at the server's address, the tunnel's when the build names none", async () => {
        const stream = await mountHook();

        expect(stream.requestedUrl).toBe("http://127.0.0.1:18473/api/v1/vehiclePositions:stream");
    });

    it("starts with no vehicles, no trails and no newest event time", async () => {
        await mountHook();

        expect(heldVehicles()).toEqual([]);
        expect(selectTrails(held())).toEqual([]);
        expect(selectNewestEventSeconds(held())).toBeNull();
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

    it("publishes the trail of a vehicle with the time it was taken, for the map's playhead", async () => {
        vi.setSystemTime(new Date("2026-11-25T12:00:00Z"));
        const stream = await mountHook();
        await stream.send(
            ["vehicle-position", VALID],
            ["vehicle-position", VALID.replace("10:00:00Z", "10:00:04Z").replace("24.9384", "24.94")],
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

    it("drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own", async () => {
        const stream = await mountHook();
        await stream.send(
            ["vehicle-position", VALID],
            [
                "vehicle-position",
                VALID.replace("01216", "09999").replace("10:00:00Z", "10:03:02Z").replace("10:00:01Z", "10:03:02Z"),
            ],
        );

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["09999"]);
    });

    it("carries the performance.now() of each live message of a batch in the snapshot", async () => {
        const stream = await mountHook();
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1400);
        await stream.send(["vehicle-position", VALID], ["vehicle-position", VALID.replace("10:00:00Z", "10:00:01Z")]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectReceivedAtMs(held())).toEqual([1000, 1400]);
    });

    it("gives each batch only its own receipt times", async () => {
        const stream = await mountHook();
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2500);
        await stream.send(["vehicle-position", VALID]);
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        await stream.send(["vehicle-position", VALID.replace("10:00:00Z", "10:00:01Z")]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectReceivedAtMs(held())).toEqual([2500]);
        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("gives a batch no receipt time of a message that a backlog discarded", async () => {
        const stream = await mountHook();
        vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2500);
        await stream.send(
            ["vehicle-position", VALID],
            ["vehicle-backlog", BACKLOG_OF_THREE],
            ["vehicle-position", VALID.replace("10:00:00Z", "10:00:03Z")],
        );

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectReceivedAtMs(held())).toEqual([2500]);
    });

    it("warns once, naming the reason, when a position event carries no text data", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();

        await stream.deliver("vehicle-position", null);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("rejected: event carried no text data");
    });

    it("applies nothing at the tick when a position event carries no text data", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.deliver("vehicle-position", null);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles()).toEqual([]);
    });

    it("gives the backlog event's snapshot no receipt times", async () => {
        const stream = await mountHook();

        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);

        expect(selectReceivedAtMs(held())).toEqual([]);
    });

    it("warns once, naming the reason, when a message is not valid JSON", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();

        await stream.send(["vehicle-position", "{not json"]);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");
    });

    it("publishes the message that follows one that is not valid JSON", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.send(["vehicle-position", "{not json"], ["vehicle-position", VALID]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("shows the trail of a backlog event at once, with no timer advanced", async () => {
        const stream = await mountHook();

        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);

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

    it("adds a live message later than the backlog to the backlog's trail at the tick", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);
        await stream.send([
            "vehicle-position",
            VALID.replace("10:00:00Z", "10:00:03Z").replace("10:00:01Z", "10:00:04Z").replace("60.1699", "60.1702"),
        ]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2, 3]]);
    });

    it("warns once, naming the reason, when a backlog event is not valid JSON", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();

        await stream.send(["vehicle-backlog", "{not json"]);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("not valid JSON");
    });

    it("publishes a live message that follows a backlog event that is not valid JSON", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", "{not json"], ["vehicle-position", VALID]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("warns once and applies nothing when a backlog event carries no text data", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();

        await stream.deliver("vehicle-backlog", null);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain("rejected: event carried no text data");
        expect(selectTrails(held())).toEqual([]);
    });

    it("replaces the trail with the points of a second backlog of older points", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);

        await stream.send([
            "vehicle-backlog",
            '{"vehicles":[{"operator_id":"0055","vehicle_number":"01216","mode":"tram","ingest_time_ms":1795600802000,' +
                '"points":[[1795600801000,60.17,24.9384],[1795600802000,60.1701,24.9384]]}],"halts":[]}',
        ]);

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[1, 2]]);
    });

    it("clears the map when the second backlog has no vehicles", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);

        await stream.send(["vehicle-backlog", '{"vehicles":[],"halts":[]}']);

        expect(heldVehicles()).toEqual([]);
        expect(selectTrails(held())).toEqual([]);
    });

    it("discards a live message that was received before a backlog and not yet ticked", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-position", VALID.replace("01216", "09999")], ["vehicle-backlog", BACKLOG_OF_THREE]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("changes nothing when a backlog does not parse", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);

        await stream.send(["vehicle-backlog", "{not json"]);

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2]]);
    });

    it("keeps the waiting messages when a backlog does not parse", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.send(
            ["vehicle-backlog", BACKLOG_OF_THREE],
            [
                "vehicle-position",
                VALID.replace("10:00:00Z", "10:00:03Z").replace("10:00:01Z", "10:00:04Z").replace("60.1699", "60.1702"),
            ],
        );
        await stream.send(["vehicle-backlog", "{not json"]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectTrails(held()).map((trail) => trail.eventSeconds)).toEqual([[0, 1, 2, 3]]);
    });

    it("draws the ring of a halt event at the tick although no position arrived in that second", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE], ["vehicle-halt", ARRIVAL]);
        expect(selectHaltRings(held())).toEqual([]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("draws the rings of the halts a backlog lists at once", async () => {
        const stream = await mountHook();

        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE.replace('"halts":[]', `"halts":[${ARRIVAL}]`)]);

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("discards a halt event that was received before a backlog and not yet ticked", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-halt", ARRIVAL], ["vehicle-backlog", BACKLOG_OF_THREE]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([]);
    });

    it.each([
        ["is not valid JSON", "{not json", "not valid JSON"],
        ["carries no text data", null, "event carried no text data"],
    ])("warns once and draws the next halt when a halt event %s", async (_name, data, reason) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE]);
        await stream.deliver("vehicle-halt", data);
        await stream.send(["vehicle-halt", ARRIVAL]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain(reason);
        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("publishes the vehicle that follows a position message whose JSON is null", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-position", "null"], ["vehicle-position", VALID]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
    });

    it("draws the halt that follows a halt message whose JSON is null", async () => {
        const stream = await mountHook();
        await stream.send(["vehicle-backlog", BACKLOG_OF_THREE], ["vehicle-halt", "null"], ["vehicle-halt", ARRIVAL]);

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(selectHaltRings(held())).toEqual([ARRIVAL_RING]);
    });

    it("opens a new stream and takes its backlog 3000 ms after a 502", async () => {
        await mountRefused();
        server.once("request", (_request, response: ServerResponse) => {
            response.writeHead(200, { "content-type": "text/event-stream" });
            response.write(`event: vehicle-backlog\ndata: ${BACKLOG_OF_THREE}\n\n`);
        });

        vi.advanceTimersByTime(3000);

        await vi.waitFor(() => {
            expect(heldVehicles().map((v) => v.vehicle_number)).toEqual(["01216"]);
        });
        expect(opened).toHaveLength(2);
    });

    it("opens no new stream before 3000 ms have passed since a 502", async () => {
        await mountRefused();

        vi.advanceTimersByTime(2999);

        expect(opened).toHaveLength(1);
    });

    it("opens no new stream when unmounted while waiting after a 502", async () => {
        const stream = await mountRefused();

        stream.unmount();
        vi.advanceTimersByTime(3000);

        expect(opened).toHaveLength(1);
    });

    it("leaves a stream that drops to the browser's own retry", async () => {
        const stream = await mountHook();
        const dropped = once(stream.source, "error");

        stream.response.end();
        await dropped;
        vi.advanceTimersByTime(3000);

        expect(opened).toHaveLength(1);
    });

    it("closes the stream when the component unmounts", async () => {
        const stream = await mountHook();
        const hungUp = once(stream.response, "close");
        expect(stream.source.readyState).toBe(EventSource.OPEN);

        stream.unmount();

        expect(stream.source.readyState).toBe(EventSource.CLOSED);
        await hungUp;
        expect(vi.getTimerCount()).toBe(0);
    });
});
