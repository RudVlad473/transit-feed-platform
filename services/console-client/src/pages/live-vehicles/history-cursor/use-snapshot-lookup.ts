import { isNil } from "es-toolkit";
import { useEffect } from "react";

import { fetchSnapshot, type PastMoment } from "@/entities/vehicle";

import { useCursorStore } from "./cursor-store";
import { LOOKUP_EVENT_KIND } from "./lookup-event-kind";
import { applyLookupEvent, IDLE_SCHEDULE, type LookupEvent, selectLookupMoment } from "./lookup-schedule";
import { useRecordingHistoryStore } from "./recording-history-store";
import { hasNoRecordedData, resolveCursorStatus } from "./resolve-cursor-status";

/** Looks up the moments the cursor comes to, by the rules of the lookup schedule. */
export const useSnapshotLookup = (): void => {
    useEffect(() => {
        let schedule = IDLE_SCHEDULE;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let isStopped = false;

        const send = (event: LookupEvent): void => {
            if (isStopped) {
                return;
            }
            const step = applyLookupEvent(schedule, event);
            schedule = step.schedule;
            clearTimeout(timer);
            if (!isNil(step.wakeAtMs)) {
                timer = setTimeout(() => {
                    send({ kind: LOOKUP_EVENT_KIND.ELAPSED, nowMs: performance.now() });
                }, step.wakeAtMs - performance.now());
            }
            if (!isNil(step.ask)) {
                void ask(step.ask);
            }
            // Last: an answer can move the cursor, which sends the next event before this call returns.
            if (!isNil(step.outcome)) {
                useCursorStore.getState().receiveOutcome(step.outcome, schedule.refusals);
            }
        };
        // No time limit of its own: the browser's network timeout ends a lookup that never answers.
        const ask = async (moment: PastMoment): Promise<void> => {
            const outcome = await fetchSnapshot(moment);
            send({ kind: LOOKUP_EVENT_KIND.ANSWERED, outcome, nowMs: performance.now() });
        };
        const select = (): void => {
            const cursor = useCursorStore.getState();
            const status = resolveCursorStatus(cursor, useRecordingHistoryStore.getState().history);
            if (hasNoRecordedData(status)) {
                cursor.dropPicture();
            }
            const moment = selectLookupMoment(cursor.target, status);
            send({ kind: LOOKUP_EVENT_KIND.SELECTED, moment, nowMs: performance.now() });
        };

        const unsubscribe = useCursorStore.subscribe(select);
        // A history read meanwhile can show that the moment has no data.
        const unfollowHistory = useRecordingHistoryStore.subscribe(select);
        select();
        return () => {
            isStopped = true;
            unsubscribe();
            unfollowHistory();
            clearTimeout(timer);
        };
    }, []);
};
