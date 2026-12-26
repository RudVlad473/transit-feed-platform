import { create } from "zustand";

import type { RecordingHistory } from "./recording-history-outcome";

type RecordingHistoryStore = {
    /** The last recording history read; null before the first. */
    readonly history: RecordingHistory | null;
    readonly receiveHistory: (history: RecordingHistory) => void;
};

export const useRecordingHistoryStore = create<RecordingHistoryStore>()((set) => ({
    history: null,
    receiveHistory: (history) => {
        set({ history });
    },
}));
