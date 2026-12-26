import { cva } from "class-variance-authority";

export const buttonClasses = cva(
    "inline-flex cursor-pointer items-center justify-center gap-2 border text-body font-medium text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-strong disabled:cursor-default disabled:opacity-40",
    {
        variants: {
            variant: {
                outline: "rounded-control border-control-line bg-control enabled:hover:bg-control-hover",
                glass: "rounded-panel border-glass-line bg-glass backdrop-blur-glass enabled:hover:bg-control-hover",
                warm: "rounded-control border-past bg-past text-past-ink enabled:hover:bg-past-hover",
                // A cell of a button row, which the row's own lines divide.
                cell: "relative rounded-none border-0 bg-cell focus-visible:z-10 enabled:hover:bg-cell-hover disabled:text-cell-disabled-ink disabled:opacity-100",
            },
            // `touch` is the height the phone layout gives a finger.
            size: { regular: "h-9", touch: "h-11" },
            square: { true: "p-0", false: "px-3" },
        },
        compoundVariants: [
            { square: true, size: "regular", class: "w-9" },
            { square: true, size: "touch", class: "w-11" },
        ],
        defaultVariants: { variant: "outline", size: "regular", square: false },
    },
);
