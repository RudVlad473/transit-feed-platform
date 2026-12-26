import { Icon, type IconProps } from "./icon";

/** Points down: this opens a list or a part below. */
export const ChevronIcon = (props: IconProps) => (
    <Icon strokeWidth={2} {...props}>
        <path d="M6 9l6 6 6-6" />
    </Icon>
);
