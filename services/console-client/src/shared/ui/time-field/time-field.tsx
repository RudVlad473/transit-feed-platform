import type { Input } from "@base-ui/react/input";

export type TimeFieldProps = Omit<
    Input.Props,
    // `size` is the input's width in characters, a number: here it is the height.
    "className" | "defaultValue" | "onSubmit" | "onValueChange" | "size" | "type" | "value"
> & {
    /** The field's accessible name, which says the zone the time is in. */
    readonly label: string;
    /** `HH:MM:SS`, or empty. */
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    /** Enter in the field. */
    readonly onSubmit: () => void;
    readonly size?: "regular" | "touch";
    readonly className?: string;
};

export const TimeField = ({ label, value }: TimeFieldProps) => (
    <input type="time" aria-label={label} value={value} readOnly={true} />
);
