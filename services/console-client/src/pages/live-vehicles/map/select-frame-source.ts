import type { HaltRing, VehicleTrail } from "@/entities/vehicle";

import { CURSOR_STATUS } from "../history-cursor/cursor-status-kind";
import { type CursorStatus, hasNoRecordedData } from "../history-cursor/resolve-cursor-status";

/** What one frame draws, and where its playhead stands. */
export type FrameSource = {
    readonly trails: readonly VehicleTrail[];
    readonly haltRings: readonly HaltRing[];
    readonly pastHaltRings: readonly HaltRing[];
    readonly playheadSeconds: number;
};

// One object, so that the layers are not uploaded again with every frame.
const EMPTY_MAP: FrameSource = { trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 };

/**
 * The live picture, the past one while the cursor is in the past, or nothing where nothing was recorded. Null before a
 * past moment has a picture: the map then keeps the frame it last drew.
 */
export const selectFrameSource = (
    status: CursorStatus,
    picture: FrameSource | null,
    live: FrameSource,
): FrameSource | null => {
    if (status.kind === CURSOR_STATUS.LIVE) {
        return live;
    }
    return hasNoRecordedData(status) ? EMPTY_MAP : picture;
};
