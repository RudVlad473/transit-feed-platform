import { useShallow } from "zustand/react/shallow";

import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";
import { type CursorStatus, resolveCursorStatus } from "./resolve-cursor-status";

/** What the page shows for the time cursor, anew whenever the cursor or the recording history changes it. */
export const useCursorStatus = (): CursorStatus => {
    // The parts, not the status: that is a new object on every call, which a selector must not return.
    const cursor = useCursorStore(useShallow(({ target, answer, refusals }) => ({ target, answer, refusals })));
    const history = useRecordingHistoryStore((state) => state.history);

    return resolveCursorStatus(cursor, history);
};
