import { ChipSwatch, resolveClasses, Toggle } from "@/shared/ui";

export type LegendEntryProps = {
    readonly label: string;
    /** The colour class of the entry's swatch. */
    readonly swatch: string;
    /** Whether the map shows the Vehicles under this entry. */
    readonly isShown: boolean;
    readonly onToggle: () => void;
};

export const LegendEntry = ({ label, swatch, isShown, onToggle }: LegendEntryProps) => (
    <li className="flex">
        <Toggle
            look="chip"
            pressed={isShown}
            onPressedChange={() => {
                onToggle();
            }}
        >
            {/* Dimmed while hidden; the entry is struck through too, so colour is not the only sign. */}
            <ChipSwatch className={resolveClasses("w-3 group-not-aria-pressed:opacity-40 wide:w-3.5", swatch)} />

            {label}
        </Toggle>
    </li>
);
