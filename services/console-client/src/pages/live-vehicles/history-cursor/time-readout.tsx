import type { CursorTarget } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { formatCursorMoment } from "./format-cursor-moment";
import { usePresentTime } from "./use-present-time";

export type TimeReadoutProps = {
    readonly readNowMs: () => number;
    /** Where a drag of the track has got to, shown before it is asked for; null while there is none. */
    readonly draggedTarget: CursorTarget | null;
};

/** The moment the cursor is at, the present while live. */
export const TimeReadout = ({ readNowMs, draggedTarget }: TimeReadoutProps) => {
    const target = useCursorStore((state) => state.target);
    const presentMs = usePresentTime(readNowMs);

    return <span className="tabular-nums">{formatCursorMoment(draggedTarget ?? target, presentMs)}</span>;
};
