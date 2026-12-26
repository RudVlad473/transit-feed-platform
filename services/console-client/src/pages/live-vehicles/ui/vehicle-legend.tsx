import { type LegendMode } from "../map/legend-mode";
import { LegendEntry } from "./legend-entry";

/** Each mode's name and the class of its token, written out so that Tailwind finds it. */
const LEGEND_ENTRIES = {
    bus: { label: "Bus", swatch: "bg-mode-bus" },
    tram: { label: "Tram", swatch: "bg-mode-tram" },
    train: { label: "Train", swatch: "bg-mode-train" },
    metro: { label: "Metro", swatch: "bg-mode-metro" },
    ferry: { label: "Ferry", swatch: "bg-mode-ferry" },
    other: { label: "Other", swatch: "bg-mode-other" },
} as const satisfies Record<LegendMode, { readonly label: string; readonly swatch: string }>;

export type VehicleLegendProps = {
    readonly hiddenModes: ReadonlySet<LegendMode>;
    readonly onModeToggle: (mode: LegendMode) => void;
};

/**
 * The colours of the modes, each a button that shows or hides its Vehicles, and apart from them the ring that marks a
 * halted vehicle, which is no mode.
 */
export const VehicleLegend = ({ hiddenModes, onModeToggle }: VehicleLegendProps) => (
    <>
        <ul
            aria-label="Modes"
            className="flex w-full list-none flex-wrap items-center gap-x-3 wide:w-auto wide:gap-x-4"
        >
            {(Object.keys(LEGEND_ENTRIES) as LegendMode[]).map((mode) => (
                <LegendEntry
                    key={mode}
                    label={LEGEND_ENTRIES[mode].label}
                    swatch={LEGEND_ENTRIES[mode].swatch}
                    isShown={!hiddenModes.has(mode)}
                    onToggle={() => {
                        onModeToggle(mode);
                    }}
                />
            ))}
        </ul>

        <p className="flex items-center gap-1.25 text-ink-muted wide:gap-1.5">
            <span aria-hidden="true" className="size-2.25 rounded-full border-2 border-mode-other" />
            Halted at a stop
        </p>
    </>
);
