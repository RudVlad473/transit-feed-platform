import { resolveClasses } from "../resolve-classes";

export type ChipSwatchProps = {
    /** The colour class of what the swatch stands for. */
    readonly className: string;
};

export const ChipSwatch = ({ className }: ChipSwatchProps) => (
    <span aria-hidden="true" className={resolveClasses("h-0.75 w-3.5 shrink-0", className)} />
);
