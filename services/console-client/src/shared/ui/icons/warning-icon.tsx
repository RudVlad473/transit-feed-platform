import { Icon, type IconProps } from "./icon";

/** A warning triangle: the data is old. */
export const WarningIcon = (props: IconProps) => (
    <Icon strokeWidth={2.2} {...props}>
        <path d="M12 3L2 21h20L12 3z" />

        <path d="M12 10v5" />

        <path d="M12 18h.01" />
    </Icon>
);
