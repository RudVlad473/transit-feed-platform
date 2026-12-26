export type SelectProps = {
    /** The select's accessible name. */
    readonly label: string;
    readonly options: readonly { readonly value: string; readonly label: string }[];
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    readonly size?: "regular" | "touch";
    readonly className?: string;
};

export const Select = ({ label, options, value }: SelectProps) => (
    <button type="button" role="combobox" aria-label={label} aria-expanded="false" aria-controls="none">
        {options.find((option) => option.value === value)?.label}
    </button>
);
