import { isNil } from "es-toolkit";
import { useEffect } from "react";

import { getServerNowMs } from "../latency/server-clock-store";
import { CURSOR_KIND } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { fetchRecordingHistory } from "./fetch-recording-history";
import { RECORDING_HISTORY_OUTCOME } from "./recording-history-outcome";
import { useRecordingHistoryStore } from "./recording-history-store";
import { calculateHistoryWaitMs } from "./recording-history-wait";

/** Reads the recording history when the page opens, when the cursor leaves live and while it stays in the past. */
export const useRecordingHistory = (): void => {
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        let isStopped = false;
        let isReading = false;

        const read = async (): Promise<void> => {
            clearTimeout(timer);
            // The reading under way sets the next one.
            if (isReading) {
                return;
            }
            isReading = true;
            const outcome = await fetchRecordingHistory();
            isReading = false;
            if (isStopped) {
                return;
            }
            if (outcome.kind === RECORDING_HISTORY_OUTCOME.HISTORY) {
                useRecordingHistoryStore.getState().receiveHistory(outcome.history, getServerNowMs());
            }
            const waitMs = calculateHistoryWaitMs(outcome, useCursorStore.getState().target.kind);
            if (!isNil(waitMs)) {
                timer = setTimeout(() => void read(), waitMs);
            }
        };

        const unsubscribe = useCursorStore.subscribe((state, previous) => {
            if (previous.target.kind === CURSOR_KIND.LIVE && state.target.kind === CURSOR_KIND.PAST) {
                void read();
            }
        });
        void read();
        return () => {
            isStopped = true;
            unsubscribe();
            clearTimeout(timer);
        };
    }, []);
};
