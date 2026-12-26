import type { Toggle as BaseToggle } from "@base-ui/react/toggle";

export type ToggleProps = Omit<BaseToggle.Props, "className"> & {
    readonly look?: "glass" | "filled" | "chip";
    readonly size?: "regular" | "touch";
    readonly square?: boolean;
    readonly className?: string;
};

export const Toggle = ({ children, "aria-label": label }: ToggleProps) => (
    <button type="button" aria-label={label}>
        {typeof children === "function" ? null : children}
    </button>
);
