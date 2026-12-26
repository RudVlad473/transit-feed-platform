import type { MODE_COLOURS } from "@/shared/config";

import { LegendEntry } from "./legend-entry";

/** The class of each mode's token, written out so that Tailwind finds it. */
const LEGEND_SWATCHES = {
    bus: "bg-mode-bus",
    tram: "bg-mode-tram",
    train: "bg-mode-train",
    metro: "bg-mode-metro",
    ferry: "bg-mode-ferry",
    other: "bg-mode-other",
} as const satisfies Record<keyof typeof MODE_COLOURS, string>;

export const VehicleLegend = () => (
    <ul
        aria-label="Vehicle kinds"
        // The attribution under it takes two rows on a phone.
        className="absolute bottom-6 left-2 z-1 m-0 list-none rounded-page bg-page-panel/80 px-3 py-2 text-page-control text-page-panel-ink ring-1 ring-page-panel-ink/15 backdrop-blur-sm max-sm:bottom-12"
    >
        {Object.entries(LEGEND_SWATCHES).map(([mode, swatch]) => (
            <LegendEntry key={mode} label={mode} swatch={swatch} />
        ))}
    </ul>
);
