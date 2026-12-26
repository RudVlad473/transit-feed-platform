import type { HaltRing, VehicleTrail } from "@/entities/vehicle";

import { CURSOR_KIND, type CursorTarget } from "../history-cursor/cursor-kind";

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
    cursor: { readonly target: CursorTarget; readonly picture: FrameSource | null },
    live: FrameSource,
): FrameSource | null => (cursor.target.kind === CURSOR_KIND.LIVE ? live : cursor.picture);
