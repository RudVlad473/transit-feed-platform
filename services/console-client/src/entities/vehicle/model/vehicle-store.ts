import { create, type StoreApi, type UseBoundStore } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";
import { PROJECT_SETTINGS } from "@/shared/config";

import {
    applyReports,
    createTrails,
    EMPTY_STATE,
    removeSilentVehicles,
    type TrailLimits,
    type VehicleState,
    type VehicleTrail,
} from "./vehicle-state";

export type VehicleStoreOptions = {
    readonly trailSeconds?: number;
    readonly maxPoints?: number;
};

export type VehicleStore = VehicleState & {
    /** Computed when reports are taken, not when read: a selector has to return the same reference. */
    readonly trails: readonly VehicleTrail[];
    /** Wall clock at which `trails` was computed, so the map can carry the playhead forward. */
    readonly snapshotAtMs: number;
    /** `performance.now()` of the arrival of each report of the last batch; empty for a backlog. */
    readonly arrivalsMs: readonly number[];
    /**
     * Takes a batch of reports, in order, evicts the silent vehicles and computes the trails as they stand
     * at `nowMs`. An empty batch changes nothing; a batch that changes no vehicle still computes them.
     */
    readonly receiveReports: (
        reports: readonly VehiclePositionEvent[],
        nowMs: number,
        arrivalsMs?: readonly number[],
    ) => void;
    /**
     * Replaces the vehicles and trails held with the backlog's reports, which a reconnect opens with, also
     * for an empty list, which says the server holds nothing. The timeline origin is kept: the playhead
     * never runs backwards, so a restarted timeline would leave every trail behind it.
     */
    readonly receiveBacklog: (reports: readonly VehiclePositionEvent[], nowMs: number) => void;
};

const createSnapshot = (
    state: VehicleState,
    limits: TrailLimits,
    nowMs: number,
    arrivalsMs: readonly number[],
): Partial<VehicleStore> => {
    const kept = removeSilentVehicles(state, limits.trailSeconds);
    return { ...kept, trails: createTrails(kept), snapshotAtMs: nowMs, arrivalsMs };
};

/** The latest message of each vehicle, keyed by operator_id/vehicle_number, and its recent trail. */
export const createVehicleStore = (options: VehicleStoreOptions = {}): UseBoundStore<StoreApi<VehicleStore>> => {
    const limits: TrailLimits = {
        trailSeconds: options.trailSeconds ?? PROJECT_SETTINGS.trail.seconds,
        maxPoints: options.maxPoints ?? PROJECT_SETTINGS.trail.max_points,
    };
    return create<VehicleStore>()((set) => ({
        ...EMPTY_STATE,
        trails: [],
        snapshotAtMs: 0,
        arrivalsMs: [],
        receiveReports: (reports, nowMs, arrivalsMs = []) => {
            set((state) =>
                reports.length === 0
                    ? state
                    : createSnapshot(applyReports(state, reports, limits), limits, nowMs, arrivalsMs),
            );
        },
        receiveBacklog: (reports, nowMs) => {
            set((state) =>
                createSnapshot(
                    applyReports({ ...EMPTY_STATE, firstEventMs: state.firstEventMs }, reports, limits),
                    limits,
                    nowMs,
                    [],
                ),
            );
        },
    }));
};

export const useVehicleStore = createVehicleStore();
