import { useEffect } from "react";

import { fetchSnapshot, SNAPSHOT_OUTCOME } from "@/entities/vehicle";

import { CURSOR_KIND } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";

/** Looks up the moment the cursor is at, and asks again while it stays there without a picture. */
export const useSnapshotLookup = (): void => {
    const target = useCursorStore((state) => state.target);
    const receiveOutcome = useCursorStore((state) => state.receiveOutcome);

    useEffect(() => {
        if (target.kind !== CURSOR_KIND.PAST) {
            return undefined;
        }
        let isStopped = false;
        let retry: ReturnType<typeof setTimeout> | undefined;
        const lookUp = async (): Promise<void> => {
            const outcome = await fetchSnapshot(target.atMs);
            if (isStopped) {
                return;
            }
            receiveOutcome(outcome, 0);
            if (outcome.kind === SNAPSHOT_OUTCOME.TRY_AGAIN) {
                retry = setTimeout(() => void lookUp(), outcome.retryAfterMs);
            }
        };
        void lookUp();
        return () => {
            isStopped = true;
            clearTimeout(retry);
        };
    }, [target, receiveOutcome]);
};
