import { create } from "zustand";

import { CLOCK_SYNC } from "../config/clock-sync";
import { type ClockSample, selectBestSample } from "../lib/clock-offset";

type ServerClockStore = {
    /** The samples of the last CLOCK_SYNC.WINDOW_MS, `takenAtMs` by the browser's clock. */
    readonly samples: readonly (ClockSample & { readonly takenAtMs: number })[];
    /** The server's clock minus the browser's, from the best recent sample; null before the first. */
    readonly offsetMs: number | null;
    readonly receiveClockSample: (sample: ClockSample, takenAtMs: number) => void;
};

export const useServerClockStore = create<ServerClockStore>()((set) => ({
    samples: [],
    offsetMs: null,
    receiveClockSample: (sample, takenAtMs) => {
        set((state) => {
            const recent = state.samples.filter((held) => takenAtMs - held.takenAtMs <= CLOCK_SYNC.WINDOW_MS);
            const samples = [...recent, { ...sample, takenAtMs }];
            return { samples, offsetMs: selectBestSample(samples)?.offsetMs ?? null };
        });
    },
}));

export const selectOffsetMs = (state: ServerClockStore) => state.offsetMs;
