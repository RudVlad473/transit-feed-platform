import { cva } from "class-variance-authority";

/**
 * A field drawn as a cell of a button row, which the row's own lines divide. Its focus ring stands
 * outside it and above its neighbours, so a row that holds one must not hide its overflow.
 */
export const cellFieldClasses = cva(
    "relative rounded-none border-0 bg-cell px-3 text-body text-ink focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-strong enabled:hover:bg-cell-hover",
    { variants: { size: { regular: "h-8.5", touch: "h-11" } }, defaultVariants: { size: "regular" } },
);
