import type { SNAPSHOT_OUTCOME } from "@/entities/vehicle";

import type { CursorTarget } from "./cursor-kind";
import type { CURSOR_STATUS } from "./cursor-status-kind";
import type { RecordingHistory } from "./recording-history-outcome";

export type CursorStatus =
    | {
          readonly kind:
              | typeof CURSOR_STATUS.LIVE
              | typeof CURSOR_STATUS.LOADING
              | typeof CURSOR_STATUS.WAITING
              | typeof CURSOR_STATUS.SHOWN;
      }
    | { readonly kind: typeof CURSOR_STATUS.GAP; readonly startMs: number; readonly endMs: number }
    | { readonly kind: typeof CURSOR_STATUS.BEFORE_HISTORY; readonly startMs: number | null };

/** How the last lookup of the moment the cursor is at ended for good; null while none has. */
export type CursorAnswer = typeof SNAPSHOT_OUTCOME.PICTURE | typeof SNAPSHOT_OUTCOME.BEFORE_HISTORY | null;

export const resolveCursorStatus = (
    _cursor: { readonly target: CursorTarget; readonly answer: CursorAnswer; readonly refusals: number },
    _history: RecordingHistory | null,
): CursorStatus => ({ kind: "live" });
