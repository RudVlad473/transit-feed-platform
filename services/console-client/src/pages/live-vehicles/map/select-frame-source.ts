import type { HaltRing, VehicleTrail } from "@/entities/vehicle";

import { CURSOR_STATUS } from "../history-cursor/cursor-status-kind";
import type { CursorStatus } from "../history-cursor/resolve-cursor-status";

/** What one frame draws, and where its playhead stands. */
export type FrameSource = {
    readonly trails: readonly VehicleTrail[];
    readonly haltRings: readonly HaltRing[];
    readonly pastHaltRings: readonly HaltRing[];
    readonly playheadSeconds: number;
};

/**
 * The live picture, or the past one while the cursor is in the past. Null before a past moment has one: the map then
 * keeps the frame it last drew.
 */
export const selectFrameSource = (
    status: CursorStatus,
    picture: FrameSource | null,
    live: FrameSource,
): FrameSource | null => (status.kind === CURSOR_STATUS.LIVE ? live : picture);
