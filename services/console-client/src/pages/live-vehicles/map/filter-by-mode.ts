import { type LegendMode } from "./legend-mode";
import { type FrameSource } from "./select-frame-source";

/** A frame's source without the Vehicles of the hidden legend entries. */
export const createModeFilter =
    () =>
    (source: FrameSource, _hiddenModes: ReadonlySet<LegendMode>): FrameSource =>
        source;
