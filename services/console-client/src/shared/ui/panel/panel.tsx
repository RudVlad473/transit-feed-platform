import { cva } from "class-variance-authority";
import { isNil } from "es-toolkit";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { resolveClasses } from "../resolve-classes";

export type PanelProps = Omit<ComponentPropsWithoutRef<"div">, "className"> & {
    /** `history` for a moment with nothing to show, `notice` for a part of the page that cannot work. */
    readonly look: "history" | "notice";
    readonly heading: string;
    /** A short line over the heading, with the icon before it. The history look's only. */
    readonly eyebrow?: string;
    readonly icon?: ReactNode;
    readonly actions?: ReactNode;
    readonly className?: string;
};

const panelClasses = cva("w-full rounded-panel border p-5 font-serif text-body text-ink sm:p-6", {
    variants: {
        look: {
            history: "max-w-105 border-panel-line bg-panel shadow-panel",
            notice: "flex max-w-115 flex-col gap-2.5 border-glass-line bg-notice sm:flex-row sm:gap-4",
        },
    },
});

const columnClasses = cva("flex min-w-0 flex-col gap-2.5", {
    variants: { look: { history: "sm:gap-3", notice: "sm:gap-2" } },
});

/** A message with its heading and what can be done about it. Its role is the caller's. */
export const Panel = ({ look, heading, eyebrow, icon, actions, className, children, ...props }: PanelProps) => (
    <div {...props} className={resolveClasses(panelClasses({ look }), className)}>
        {look === "notice" && !isNil(icon) ? <span className="shrink-0 text-ink-muted sm:mt-0.5">{icon}</span> : null}

        <div className={columnClasses({ look })}>
            {isNil(eyebrow) ? null : (
                <p className="flex items-center gap-2 text-caption font-semibold tracking-eyebrow text-past uppercase">
                    {icon}

                    {eyebrow}
                </p>
            )}

            <h2 className="text-title font-semibold">{heading}</h2>

            <div className="text-ink-muted">{children}</div>

            {/* One action takes the whole line, two share it. */}
            {isNil(actions) ? null : <div className="mt-1 grid auto-cols-fr grid-flow-col gap-2">{actions}</div>}
        </div>
    </div>
);
