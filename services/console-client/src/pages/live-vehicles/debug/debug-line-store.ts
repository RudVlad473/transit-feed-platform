import { create } from "zustand";

type DebugLineStore = {
    /** deck.gl's line. */
    readonly metricsLine: string;
    /** The frame loop's line. */
    readonly frameLine: string;
    readonly receiveMetricsLine: (line: string) => void;
    readonly receiveFrameLine: (line: string) => void;
};

/** What the map says for the debug readout, which lies over it and is no part of it. */
export const useDebugLineStore = create<DebugLineStore>()((set) => ({
    metricsLine: "",
    frameLine: "",
    receiveMetricsLine: (metricsLine) => {
        set({ metricsLine });
    },
    receiveFrameLine: (frameLine) => {
        set({ frameLine });
    },
}));
