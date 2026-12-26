import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { formatHelsinkiMoment, formatTypedMoment } from "./format-helsinki-time";

/** The moment a past target stands for, `Fri 11 Dec, 08:15:00`, also while it is only a typed time. */
export const formatPastMoment = (target: Extract<CursorTarget, { kind: typeof CURSOR_KIND.PAST }>): string =>
    "atMs" in target ? formatHelsinkiMoment(target.atMs) : formatTypedMoment(target.localTime);

/** The moment a cursor target stands for; live stands for the present. */
export const formatCursorMoment = (target: CursorTarget, presentMs: number): string =>
    target.kind === CURSOR_KIND.LIVE ? formatHelsinkiMoment(presentMs) : formatPastMoment(target);
