import { cva } from "class-variance-authority";

export const panelClasses = cva("w-full rounded-panel border p-5 font-serif text-body text-ink sm:p-6", {
    variants: {
        look: {
            history: "max-w-105 border-panel-line bg-panel shadow-panel",
            notice: "flex max-w-115 flex-col gap-2.5 border-glass-line bg-notice sm:flex-row sm:gap-4",
        },
    },
});

/** The heading, the text and the actions, one under another. */
export const panelColumnClasses = cva("flex min-w-0 flex-col gap-2.5", {
    variants: { look: { history: "sm:gap-3", notice: "sm:gap-2" } },
});
