import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

import shape from "../../../tokens/shape.json";
import typography from "../../../tokens/typography.json";

/** The names a token group gives classes, without its `$type` and a size's `--line-height`. */
const listTokenNames = (group: object): string[] =>
    Object.keys(group).filter((name) => !name.startsWith("$") && !name.includes("--"));

/*
 * tailwind-merge knows Tailwind's default names only: without the project's it reads `text-title` as
 * a colour and drops one of `text-title text-ink`. Read from the token sources, so that a new token
 * needs no second list. Colours need none: any name it does not know is one.
 */
const mergeClasses = extendTailwindMerge({
    extend: {
        theme: {
            text: listTokenNames(typography.text),
            font: listTokenNames(typography.font),
            "font-weight": listTokenNames(typography["font-weight"]),
            tracking: listTokenNames(typography.tracking),
            radius: listTokenNames(shape.radius),
            blur: listTokenNames(shape.blur),
            spacing: listTokenNames(shape.spacing),
            "text-shadow": listTokenNames(shape["text-shadow"]),
            shadow: listTokenNames(shape.shadow),
        },
        classGroups: { "bg-image": [{ bg: listTokenNames(shape["background-image"]) }] },
    },
});

export const resolveClasses = (...classes: ClassValue[]): string => mergeClasses(clsx(...classes));
