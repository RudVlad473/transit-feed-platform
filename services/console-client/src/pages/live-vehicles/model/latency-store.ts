import { create } from "zustand";

import type { LatencyAverages } from "../lib/latency-window";

type LatencyStore = LatencyAverages & {
    readonly receiveAverages: (averages: LatencyAverages) => void;
};

export const useLatencyStore = create<LatencyStore>()((set) => ({
    eventToScreenSeconds: null,
    ingestToScreenSeconds: null,
    receiveAverages: (averages) => {
        set(averages);
    },
}));

export const selectEventToScreenSeconds = (state: LatencyStore) => state.eventToScreenSeconds;

export const selectIngestToScreenSeconds = (state: LatencyStore) => state.ingestToScreenSeconds;
