import { isNil, isPlainObject } from "es-toolkit";

import { BACKLOG_KIND } from "./backlog-kind";
import type { HaltRing } from "./halt-state";
import { parseBacklogValue } from "./vehicle-backlog";
import type { VehicleTrail } from "./vehicle-state";
import { createVehicleStore } from "./vehicle-store";

/** What the map draws for one past moment. Nothing in it changes: a past view stands still. */
export type PastPicture = {
    /** The moment the picture is of, as the server states it. */
    readonly atMs: number;
    readonly trails: readonly VehicleTrail[];
    readonly haltRings: readonly HaltRing[];
    readonly pastHaltRings: readonly HaltRing[];
    /** `atMs` on the trails' timeline. */
    readonly playheadSeconds: number;
};

const parseJson = (text: string): unknown => {
    try {
        return JSON.parse(text);
    } catch (error) {
        if (error instanceof SyntaxError) {
            return undefined;
        }
        throw error;
    }
};

/** The picture a Snapshot's text holds, or null for a text that is no Snapshot. */
export const createPastPicture = (text: string): PastPicture | null => {
    const value = parseJson(text);
    const atMs = isPlainObject(value) && typeof value.at === "string" ? Date.parse(value.at) : Number.NaN;
    // A Snapshot lists its Vehicles and halts as the vehicle-backlog event does.
    const frame = parseBacklogValue(value);
    if (!Number.isFinite(atMs) || frame.kind === BACKLOG_KIND.REJECTED) {
        return null;
    }
    // A store of its own: it keeps its first Event time, and an earlier moment would be before that origin.
    const store = createVehicleStore();
    store.getState().receiveBacklog(frame.reports, atMs, frame.halts);
    const { trails, haltRings, pastHaltRings, firstEventMs } = store.getState();
    const playheadSeconds = isNil(firstEventMs) ? 0 : (atMs - firstEventMs) / 1000;
    return { atMs, trails, haltRings, pastHaltRings, playheadSeconds };
};
