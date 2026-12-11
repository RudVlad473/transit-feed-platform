import { isNil } from "es-toolkit";
import { useEffect } from "react";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { BACKLOG_KIND } from "../model/backlog-kind";
import { parseBacklog } from "../model/vehicle-backlog";
import { useVehicleStore } from "../model/vehicle-store";
import { STREAM_EVENT_NAME, type StreamEventName } from "./stream-event-name";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const TICK_MS = 1000;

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
 * Each caller opens its own stream into the one store, so the hook has one caller, the live page.
 * The backlog event that opens a connection replaces what the store holds when it is received, so trails exist
 * on the first render and a reconnect shows the server's picture. Live messages wait in a buffer and the
 * store takes them as one batch on each tick, and only when something arrived, so no state is copied per
 * message.
 */
export const useVehicleStream = (): void => {
    useEffect(() => {
        let pending: VehiclePositionEvent[] = [];
        // performance.now() of each pending message, on the clock of requestAnimationFrame's timestamp.
        let receivedAtMs: number[] = [];
        let pendingHalts: VehicleHaltEvent[] = [];
        const source = new EventSource(STREAM_PATH);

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
        }, TICK_MS);

        return () => {
            clearInterval(tick);
            source.close();
        };
    }, []);
};
