import { Icon, type IconProps } from "./icon";

/** A struck circle: nothing recorded. */
export const NoDataIcon = (props: IconProps) => (
    <Icon strokeWidth={2} {...props}>
        <circle cx="12" cy="12" r="9" />

        <path d="M5.5 5.5l13 13" />
    </Icon>
);
