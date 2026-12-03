import { TRAIL_STYLE } from "../config/trail-style";
import { LegendEntry } from "./legend-entry";
import { PANEL_STYLE } from "./panel-style";

export const VehicleLegend = () => (
    <ul aria-label="Vehicle kinds" className={`absolute bottom-6 left-2 z-1 m-0 list-none ${PANEL_STYLE}`}>
        {Object.entries(TRAIL_STYLE.COLOURS).map(([mode, colour]) => (
            <LegendEntry key={mode} label={mode} colour={colour} />
        ))}

        <LegendEntry label="other" colour={TRAIL_STYLE.COLOUR_UNKNOWN} />
    </ul>
);
