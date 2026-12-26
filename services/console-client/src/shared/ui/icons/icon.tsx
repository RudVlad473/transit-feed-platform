import type { ComponentPropsWithoutRef } from "react";

import { resolveClasses } from "../resolve-classes";

export type IconProps = Omit<ComponentPropsWithoutRef<"svg">, "children">;

/** The drawing shared by the icons: 16px of the text's colour, and hidden from screen readers. */
export const Icon = ({ className, ...props }: ComponentPropsWithoutRef<"svg">) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...props}
        className={resolveClasses("size-4 shrink-0", className)}
    />
);
