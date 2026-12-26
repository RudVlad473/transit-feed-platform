import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import type { VariantProps } from "class-variance-authority";

import { resolveClasses } from "../resolve-classes";
import { toggleClasses } from "./toggle-classes";

export type ToggleProps = Omit<BaseToggle.Props, "className"> &
    VariantProps<typeof toggleClasses> & { readonly className?: string };

export const Toggle = ({ look, size, square, className, ...props }: ToggleProps) => (
    <BaseToggle className={resolveClasses(toggleClasses({ look, size, square }), className)} {...props} />
);
