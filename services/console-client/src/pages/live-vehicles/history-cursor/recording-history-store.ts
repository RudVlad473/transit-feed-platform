import { create } from "zustand";

import type { ReadRecordingHistory, RecordingHistory } from "./recording-history-outcome";

type RecordingHistoryStore = {
    /** The last recording history read; null before the first. */
    readonly history: ReadRecordingHistory | null;
    readonly receiveHistory: (history: RecordingHistory, readAtMs: number) => void;
};

export const useRecordingHistoryStore = create<RecordingHistoryStore>()((set) => ({
    history: null,
    receiveHistory: (history, readAtMs) => {
        set({ history: { ...history, readAtMs } });
    },
}));
