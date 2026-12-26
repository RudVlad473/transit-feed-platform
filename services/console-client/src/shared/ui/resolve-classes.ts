import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/*
 * tailwind-merge knows Tailwind's default names only: without the project's type sizes it reads
 * `text-title` as a colour and drops one of `text-title text-ink`.
 */
const mergeClasses = extendTailwindMerge({
    extend: { theme: { text: ["caption", "label", "body", "title", "readout"] } },
});

export const resolveClasses = (...classes: ClassValue[]): string => mergeClasses(clsx(...classes));
