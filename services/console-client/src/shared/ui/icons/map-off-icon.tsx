import { Icon, type IconProps } from "./icon";

/** A struck screen: the map cannot be drawn. */
export const MapOffIcon = (props: IconProps) => (
    <Icon strokeWidth={1.75} {...props}>
        <rect x="3" y="4" width="18" height="13" rx="2" />

        <path d="M8 21h8" />

        <path d="M12 17v4" />

        <path d="M9.5 8.5l5 5" />

        <path d="M14.5 8.5l-5 5" />
    </Icon>
);
