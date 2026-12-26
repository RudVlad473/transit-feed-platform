import { Icon, type IconProps } from "./icon";

/** Forward to the end: the way back to live. */
export const SkipToEndIcon = (props: IconProps) => (
    <Icon strokeWidth={2} {...props}>
        <path d="M5 5l9 7-9 7V5z" />

        <path d="M19 5v14" />
    </Icon>
);
