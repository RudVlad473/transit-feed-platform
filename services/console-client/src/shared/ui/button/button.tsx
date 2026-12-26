import { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";

import { resolveClasses } from "../resolve-classes";
import { buttonClasses } from "./button-classes";

export type ButtonProps = Omit<BaseButton.Props, "className"> &
    VariantProps<typeof buttonClasses> & { readonly className?: string };

export const Button = ({ variant, size, square, className, ...props }: ButtonProps) => (
    <BaseButton className={resolveClasses(buttonClasses({ variant, size, square }), className)} {...props} />
);
