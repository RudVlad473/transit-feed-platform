export type ChipSwatchProps = {
    /** The colour class of what the swatch stands for. */
    readonly className: string;
};

export const ChipSwatch = ({ className }: ChipSwatchProps) => <span aria-hidden="true" className={className} />;
