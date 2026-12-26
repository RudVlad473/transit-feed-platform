import { Icon, type IconProps } from "./icon";

/** The tactical map. */
export const MapIcon = (props: IconProps) => (
    <Icon {...props}>
        <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />

        <path d="M9 4v14" />

        <path d="M15 6v14" />
    </Icon>
);
