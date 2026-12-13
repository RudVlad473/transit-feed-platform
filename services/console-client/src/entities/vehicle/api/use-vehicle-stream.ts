import { isNil } from "es-toolkit";
import { useEffect } from "react";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { BACKLOG_KIND } from "../model/backlog-kind";
import { parseBacklog } from "../model/vehicle-backlog";
import { useVehicleStore } from "../model/vehicle-store";
import { STREAM_EVENT_NAME, type StreamEventName } from "./stream-event-name";
import { VEHICLE_STREAM_SETTINGS } from "./vehicle-stream-settings";

/** The parsed JSON of a live message, or undefined, with a warning, for one that carries none. */
const parseMessage = (name: StreamEventName, event: Event): unknown => {
    const data: unknown = event instanceof MessageEvent ? event.data : undefined;
    if (typeof data !== "string") {
        console.warn(`${name} rejected: event carried no text data`);
        return undefined;
    }
    try {
        return JSON.parse(data);
    } catch (error) {
        if (error instanceof SyntaxError) {
            console.warn(`${name} rejected: message is not valid JSON: ${error.message}`);
            return undefined;
        }
        throw error;
    }
};

/**
 * Streams console-server's vehicles into the store while the caller is mounted.
 *
 * Mount it once: each caller opens its own stream into the one store. A backlog replaces what the store holds, so
 * a reconnect shows the server's picture; live messages reach the store in one batch per tick.
 */
export const useVehicleStream = (): void => {
    useEffect(() => {
        let pending: VehiclePositionEvent[] = [];
        // performance.now() of each pending message, on the clock of requestAnimationFrame's timestamp.
        let receivedAtMs: number[] = [];
        let pendingHalts: VehicleHaltEvent[] = [];
        let source: EventSource;
        let retry: ReturnType<typeof setTimeout> | undefined;

        const open = (): void => {
            source = new EventSource(VEHICLE_STREAM_SETTINGS.PATH);

            source.addEventListener(STREAM_EVENT_NAME.VEHICLE_BACKLOG, (event) => {
                const data: unknown = event instanceof MessageEvent ? event.data : undefined;
                if (typeof data !== "string") {
                    console.warn(`${STREAM_EVENT_NAME.VEHICLE_BACKLOG} rejected: event carried no text data`);
                    return;
                }
                const result = parseBacklog(data);
                if (result.kind === BACKLOG_KIND.REJECTED) {
                    console.warn(`${STREAM_EVENT_NAME.VEHICLE_BACKLOG} rejected: ${result.reason}`);
                    return;
                }
                /*
                 * The backlog is the first event of every connection, so what waits belongs to the one before
                 * and is dropped with what the browser holds.
                 */
                pending = [];
                receivedAtMs = [];
                pendingHalts = [];
                useVehicleStore.getState().receiveBacklog(result.reports, Date.now(), result.halts);
            });

            source.addEventListener(STREAM_EVENT_NAME.VEHICLE_POSITION, (event) => {
                const message = parseMessage(STREAM_EVENT_NAME.VEHICLE_POSITION, event);
                if (isNil(message)) {
                    return;
                }
                // The type is generated from the schema; console-server is the party that validates.
                pending.push(message as VehiclePositionEvent);
                receivedAtMs.push(performance.now());
            });

            source.addEventListener(STREAM_EVENT_NAME.VEHICLE_HALT, (event) => {
                const message = parseMessage(STREAM_EVENT_NAME.VEHICLE_HALT, event);
                if (!isNil(message)) {
                    pendingHalts.push(message as VehicleHaltEvent);
                }
            });

            // The browser retries a dropped stream itself, but gives up for good on an answer such as 502 or 429.
            source.addEventListener("error", () => {
                if (source.readyState === EventSource.CLOSED) {
                    source.close();
                    retry = setTimeout(open, VEHICLE_STREAM_SETTINGS.RECONNECT_MS);
                }
            });
        };
        open();

        const tick = setInterval(() => {
            const batch = pending;
            const batchReceivedAtMs = receivedAtMs;
            const halts = pendingHalts;
            pending = [];
            receivedAtMs = [];
            pendingHalts = [];
            // Halts first, so that the reports of the same second can already end them.
            useVehicleStore.getState().receiveHalts(halts);
            useVehicleStore.getState().receiveReports(batch, Date.now(), batchReceivedAtMs);
        }, VEHICLE_STREAM_SETTINGS.TICK_MS);

        return () => {
            clearInterval(tick);
            clearTimeout(retry);
            source.close();
        };
    }, []);
};
