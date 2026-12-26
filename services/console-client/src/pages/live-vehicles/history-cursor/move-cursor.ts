import type { CursorTarget } from "./cursor-kind";
import type { CURSOR_MOVE } from "./cursor-move-kind";

export type CursorMove =
    | { readonly kind: typeof CURSOR_MOVE.STEP; readonly stepMs: number }
    | { readonly kind: typeof CURSOR_MOVE.TO; readonly atMs: number }
    | { readonly kind: typeof CURSOR_MOVE.LOCAL_TIME; readonly date: string; readonly time: string }
    | { readonly kind: typeof CURSOR_MOVE.START }
    | { readonly kind: typeof CURSOR_MOVE.LIVE };

export const moveCursor = (
    target: CursorTarget,
    _move: CursorMove,
    _context: { readonly serverNowMs: number; readonly historyStartMs: number | null },
): CursorTarget => target;

export const resolveCursorKey = (_event: { readonly key: string; readonly shiftKey: boolean }): CursorMove | null =>
    null;
