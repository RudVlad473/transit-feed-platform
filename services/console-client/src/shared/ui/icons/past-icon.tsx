import { Icon, type IconProps } from "./icon";

/** A clock running back: the past is on screen. */
export const PastIcon = (props: IconProps) => (
    <Icon strokeWidth={2.2} {...props}>
        <path d="M3 12a9 9 0 1 0 3-6.7" />

        <path d="M3 4v5h5" />

        <path d="M12 8v4l3 2" />
    </Icon>
);
