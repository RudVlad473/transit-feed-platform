import { TRAIL_STYLE } from "../config/map";
import { PANEL_STYLE } from "./panel-style";

type Rgb = readonly [number, number, number];

const cssColour = ([red, green, blue]: Rgb): string => `rgb(${red.toString()} ${green.toString()} ${blue.toString()})`;

/**
 * The key to the trail colours: one entry for each kind of vehicle the map colours, read from the
 * same table the trails are drawn with, and one for every kind the page has not seen.
 */
export const VehicleLegend = () => (
    <ul aria-label="Vehicle kinds" className={`absolute bottom-6 left-2 z-1 m-0 list-none ${PANEL_STYLE}`}>
        {Object.entries(TRAIL_STYLE.COLOURS).map(([mode, colour]) => (
            <LegendEntry key={mode} label={mode} colour={colour} />
        ))}

        <LegendEntry label="other" colour={TRAIL_STYLE.COLOUR_UNKNOWN} />
    </ul>
);

const LegendEntry = ({ label, colour }: { readonly label: string; readonly colour: Rgb }) => (
    <li className="flex items-center gap-2 leading-6 capitalize">
        <span aria-hidden="true" className="h-1 w-5 rounded-full" style={{ backgroundColor: cssColour(colour) }} />

        {label}
    </li>
);
