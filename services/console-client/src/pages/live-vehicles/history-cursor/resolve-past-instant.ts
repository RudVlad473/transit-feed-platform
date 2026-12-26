import type { CURSOR_KIND, CursorTarget } from "./cursor-kind";
import { readTypedInstant } from "./format-helsinki-time";

/**
 * The instant a past target stands for, also while it is only a typed time: a step, the thumb and the distance to now
 * start from the moment the page names. The lookup sends the typed time itself.
 */
export const resolvePastInstant = (target: Extract<CursorTarget, { kind: typeof CURSOR_KIND.PAST }>): number =>
    "atMs" in target ? target.atMs : readTypedInstant(target.localTime);
