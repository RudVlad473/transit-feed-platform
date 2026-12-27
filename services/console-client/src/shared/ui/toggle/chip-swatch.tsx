import { resolveClasses } from "../resolve-classes";

export type ChipSwatchProps = {
    /** The colour class of what the swatch stands for. */
    readonly className: string;
};

export const ChipSwatch = ({ className }: ChipSwatchProps) => (
    // An even height, as its row has: half a pixel of space above it would be painted as a whole one.
    <span aria-hidden="true" className={resolveClasses("h-1 w-3.5 shrink-0", className)} />
);
