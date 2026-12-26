import { cva } from "class-variance-authority";

/** `group`, so that a mark drawn inside follows the pressed state. */
export const toggleClasses = cva(
    "group inline-flex cursor-pointer items-center justify-center text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-strong disabled:cursor-default disabled:opacity-40",
    {
        variants: {
            look: {
                // A button on the map, whose own drawing says whether it is pressed.
                glass: "gap-2.5 rounded-panel border border-glass-line bg-glass text-body font-medium backdrop-blur-glass enabled:hover:bg-control-hover",
                // The same button, filled while it is pressed.
                filled: "gap-2 rounded-panel border border-glass-line bg-glass text-body font-medium backdrop-blur-glass not-aria-pressed:enabled:hover:bg-control-hover aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-toggle-on-ink",
                // An entry of a legend, struck through while what it names is off.
                chip: "gap-1.5 rounded-mark text-label not-aria-pressed:text-ink-muted not-aria-pressed:line-through",
            },
            // `touch` is the height the phone layout gives a finger.
            size: { regular: "h-9", touch: "h-11" },
            square: { true: "p-0", false: "px-3" },
        },
        compoundVariants: [
            { square: true, size: "regular", class: "w-9" },
            { square: true, size: "touch", class: "w-11" },
            // A line of the legend is as high as the smallest target a pointer should get.
            { look: "chip", size: "regular", class: "h-6" },
            { look: "chip", square: false, class: "px-0" },
        ],
        defaultVariants: { look: "glass", size: "regular", square: false },
    },
);
