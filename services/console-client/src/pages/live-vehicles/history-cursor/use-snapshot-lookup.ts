import { isNil } from "es-toolkit";
import { useEffect } from "react";

import { fetchSnapshot } from "@/entities/vehicle";

import { type CursorTarget, CURSOR_KIND } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { LOOKUP_EVENT_KIND } from "./lookup-event-kind";
import { applyLookupEvent, IDLE_SCHEDULE, type LookupEvent } from "./lookup-schedule";

const toSelectedMs = (target: CursorTarget): number | null => (target.kind === CURSOR_KIND.PAST ? target.atMs : null);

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
            if (!isNil(step.askMs)) {
                void ask(step.askMs);
            }
            // Last: an answer can move the cursor, which sends the next event before this call returns.
            if (!isNil(step.outcome)) {
                useCursorStore.getState().receiveOutcome(step.outcome, schedule.refusals);
            }
        };
        // No time limit of its own: the browser's network timeout ends a lookup that never answers.
        const ask = async (atMs: number): Promise<void> => {
            const outcome = await fetchSnapshot(atMs);
            send({ kind: LOOKUP_EVENT_KIND.ANSWERED, outcome, nowMs: performance.now() });
        };
        const select = (target: CursorTarget): void => {
            send({ kind: LOOKUP_EVENT_KIND.SELECTED, atMs: toSelectedMs(target), nowMs: performance.now() });
        };

        const unsubscribe = useCursorStore.subscribe((state) => {
            select(state.target);
        });
        select(useCursorStore.getState().target);
        return () => {
            isStopped = true;
            unsubscribe();
            clearTimeout(timer);
        };
    }, []);
};
