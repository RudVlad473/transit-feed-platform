import type { CursorTarget } from "./cursor-kind";
import type { RecordingHistoryOutcome } from "./recording-history-outcome";

export const calculateHistoryWaitMs = (
    _outcome: RecordingHistoryOutcome,
    _cursorKind: CursorTarget["kind"],
): number | null => 0;
