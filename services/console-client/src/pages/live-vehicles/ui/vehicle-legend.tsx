import { TRAIL_STYLE } from "../config/trail-style";
import { LegendEntry } from "./legend-entry";

export const VehicleLegend = () => (
    <ul
        aria-label="Vehicle kinds"
        className="absolute bottom-6 left-2 z-1 m-0 list-none rounded bg-panel/80 px-3 py-2 text-sm text-panel-ink ring-1 ring-panel-ink/15 backdrop-blur-sm"
    >
        {Object.entries(TRAIL_STYLE.COLOURS).map(([mode, colour]) => (
            <LegendEntry key={mode} label={mode} colour={colour} />
        ))}

        <LegendEntry label="other" colour={TRAIL_STYLE.COLOUR_UNKNOWN} />
    </ul>
);
