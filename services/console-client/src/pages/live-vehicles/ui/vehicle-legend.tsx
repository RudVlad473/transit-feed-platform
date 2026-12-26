import type { MODE_COLOURS } from "@/shared/config";

import { LegendEntry } from "./legend-entry";

/** Each mode's name and the class of its token, written out so that Tailwind finds it. */
const LEGEND_ENTRIES = {
    bus: { label: "Bus", swatch: "bg-mode-bus" },
    tram: { label: "Tram", swatch: "bg-mode-tram" },
    train: { label: "Train", swatch: "bg-mode-train" },
    metro: { label: "Metro", swatch: "bg-mode-metro" },
    ferry: { label: "Ferry", swatch: "bg-mode-ferry" },
    other: { label: "Other", swatch: "bg-mode-other" },
} as const satisfies Record<keyof typeof MODE_COLOURS, { readonly label: string; readonly swatch: string }>;

export type VehicleLegendProps = {
    readonly hiddenModes: ReadonlySet<keyof typeof LEGEND_ENTRIES>;
    readonly onModeToggle: (mode: keyof typeof LEGEND_ENTRIES) => void;
};

/** The colours of the modes, and apart from them the ring that marks a halted vehicle, which is no mode. */
export const VehicleLegend = (_props: Partial<VehicleLegendProps>) => (
    <>
        <ul
            aria-label="Modes"
            className="flex w-full list-none flex-wrap items-center gap-x-3 wide:w-auto wide:gap-x-4"
        >
            {Object.entries(LEGEND_ENTRIES).map(([mode, { label, swatch }]) => (
                <LegendEntry key={mode} label={label} swatch={swatch} />
            ))}
        </ul>

        <p className="flex items-center gap-1.25 text-ink-muted wide:gap-1.5">
            <span aria-hidden="true" className="size-2.25 rounded-full border-2 border-mode-other" />
            Halted at a stop
        </p>
    </>
);
