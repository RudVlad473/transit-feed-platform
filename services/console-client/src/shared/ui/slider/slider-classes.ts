import { cva } from "class-variance-authority";

// The hit area, which the 4px track lies in the middle of.
export const sliderControlClasses = cva("group relative flex w-full cursor-pointer touch-none items-center", {
    variants: { size: { regular: "h-6", touch: "h-11" } },
});

export const sliderFillClasses = cva("rounded-mark transition-colors", {
    variants: { tone: { live: "bg-track-fill", past: "bg-past" } },
});

export const sliderThumbClasses = cva(
    "rounded-sharp shadow-thumb-halo transition-transform group-hover:scale-x-135 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-strong",
    {
        variants: {
            tone: { live: "bg-thumb", past: "bg-past" },
            shape: { line: "", square: "" },
            size: { regular: "", touch: "" },
        },
        compoundVariants: [
            { shape: "line", size: "regular", class: "h-4.5 w-1.5" },
            { shape: "line", size: "touch", class: "h-6 w-2" },
            { shape: "square", size: "regular", class: "size-2.5" },
            { shape: "square", size: "touch", class: "size-3" },
        ],
    },
);
