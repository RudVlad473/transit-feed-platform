import { Input } from "@base-ui/react/input";
import type { KeyboardEvent } from "react";

import { cellFieldClasses } from "../cell-field-classes";
import { resolveClasses } from "../resolve-classes";

export type TimeFieldProps = Omit<
    Input.Props,
    // `size` is the input's width in characters, a number: here it is the height.
    "className" | "defaultValue" | "onSubmit" | "onValueChange" | "size" | "type" | "value"
> & {
    /** The field's accessible name, which says the zone the time is in. */
    readonly label: string;
    /** The browser's time string, `HH:MM:SS` (a browser may leave out seconds of 0), or empty. */
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    /** Enter in the field. */
    readonly onSubmit: () => void;
    readonly size?: "regular" | "touch";
    readonly className?: string;
};

export const TimeField = ({
    label,
    onValueChange,
    onSubmit,
    size = "regular",
    className,
    ...props
}: TimeFieldProps) => {
    const handleValueChange = (next: string) => {
        onValueChange(next);
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            event.preventDefault();
            onSubmit();
        }
    };

    return (
        <Input
            {...props}
            type="time"
            // A step of 1 s gives the field its seconds.
            step={1}
            aria-label={label}
            onValueChange={handleValueChange}
            onKeyDown={handleKeyDown}
            /*
             * The dark scheme draws the field's own parts light. The least width fits the AM or PM of a
             * browser that writes them, which a narrower field cuts off without a sign.
             */
            className={resolveClasses(cellFieldClasses({ size }), "min-w-36 tabular-nums scheme-dark", className)}
        />
    );
};
