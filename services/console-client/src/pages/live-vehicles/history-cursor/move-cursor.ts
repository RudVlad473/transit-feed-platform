import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_LIMITS } from "./cursor-limits";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { formatHelsinkiLocalTime } from "./format-helsinki-time";

export type CursorMove =
    | { readonly kind: typeof CURSOR_MOVE.STEP; readonly stepMs: number }
    | { readonly kind: typeof CURSOR_MOVE.TO; readonly atMs: number }
    | { readonly kind: typeof CURSOR_MOVE.LOCAL_TIME; readonly date: string; readonly time: string }
    | { readonly kind: typeof CURSOR_MOVE.START }
    | { readonly kind: typeof CURSOR_MOVE.LIVE };

/** What a move is measured against. */
type MoveContext = {
    readonly serverNowMs: number;
    /** The start of the history as last read; null when none is known. */
    readonly historyStartMs: number | null;
};

const LIVE: CursorTarget = { kind: CURSOR_KIND.LIVE };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// A time field leaves the seconds out when they are 0.
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/** The instant the cursor is at, or was last at before a typed time; null when there is none. */
const resolveInstant = (target: CursorTarget): number | null => {
    if (target.kind === CURSOR_KIND.LIVE) {
        return null;
    }
    return "atMs" in target ? target.atMs : target.fromAtMs;
};

const moveToTypedTime = (target: CursorTarget, date: string, time: string, presentMs: number): CursorTarget => {
    if (!DATE.test(date) || !TIME.test(time)) {
        return target;
    }
    const localTime = `${date}T${time.length === 5 ? `${time}:00` : time}`;
    // Both are Helsinki times written alike, so their order as text is their order in time.
    return localTime >= formatHelsinkiLocalTime(presentMs)
        ? LIVE
        : { kind: CURSOR_KIND.PAST, localTime, fromAtMs: resolveInstant(target) };
};

/**
 * Where the cursor goes for a move: the same target when the move asks for nothing. The present and later are live.
 * A step or a move to the start stops short of the history's start; a named instant or a typed time does not, so that
 * what lies before the history can be seen to be so.
 */
export const moveCursor = (target: CursorTarget, move: CursorMove, context: MoveContext): CursorTarget => {
    const presentMs = Math.floor(context.serverNowMs / 1000) * 1000;
    // The start moves on with the present, and the one read last can be as old as the page.
    const oldestKeptMs = presentMs - CURSOR_LIMITS.SPAN_MS;
    const startMs = Math.max(context.historyStartMs ?? oldestKeptMs, oldestKeptMs);
    const toTarget = (atMs: number): CursorTarget => (atMs >= presentMs ? LIVE : { kind: CURSOR_KIND.PAST, atMs });
    const afterStartMs = startMs + CURSOR_LIMITS.START_MARGIN_MS;

    switch (move.kind) {
        case CURSOR_MOVE.STEP: {
            // Live, and a typed time entered from live, have no instant: the step starts at the present.
            const atMs = (resolveInstant(target) ?? presentMs) + move.stepMs;
            return toTarget(atMs < startMs ? afterStartMs : atMs);
        }
        case CURSOR_MOVE.TO: {
            return toTarget(move.atMs);
        }
        case CURSOR_MOVE.LOCAL_TIME: {
            return moveToTypedTime(target, move.date, move.time, presentMs);
        }
        case CURSOR_MOVE.START: {
            return toTarget(afterStartMs);
        }
        case CURSOR_MOVE.LIVE: {
            return LIVE;
        }
    }
};

const step = (stepMs: number): CursorMove => ({ kind: CURSOR_MOVE.STEP, stepMs });

/** The move a key asks of the time track; null for a key that is not the track's. */
export const resolveCursorKey = ({
    key,
    shiftKey,
}: {
    readonly key: string;
    readonly shiftKey: boolean;
}): CursorMove | null => {
    const arrowStepMs = shiftKey ? CURSOR_LIMITS.MIDDLE_STEP_MS : CURSOR_LIMITS.SHORT_STEP_MS;
    switch (key) {
        case "ArrowLeft":
        case "ArrowDown": {
            return step(-arrowStepMs);
        }
        case "ArrowRight":
        case "ArrowUp": {
            return step(arrowStepMs);
        }
        case "PageUp": {
            return step(CURSOR_LIMITS.LONG_STEP_MS);
        }
        case "PageDown": {
            return step(-CURSOR_LIMITS.LONG_STEP_MS);
        }
        case "Home": {
            return { kind: CURSOR_MOVE.START };
        }
        case "End": {
            return { kind: CURSOR_MOVE.LIVE };
        }
        default: {
            return null;
        }
    }
};
