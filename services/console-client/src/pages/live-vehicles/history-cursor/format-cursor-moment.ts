import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { formatHelsinkiMoment, formatTypedMoment } from "./format-helsinki-time";

/** The moment a cursor target stands for, `Fri 11 Dec, 08:15:00`; live stands for the present. */
export const formatCursorMoment = (target: CursorTarget, presentMs: number): string => {
    if (target.kind === CURSOR_KIND.LIVE) {
        return formatHelsinkiMoment(presentMs);
    }
    return "atMs" in target ? formatHelsinkiMoment(target.atMs) : formatTypedMoment(target.localTime);
};
