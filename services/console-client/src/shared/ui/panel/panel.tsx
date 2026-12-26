import type { ComponentPropsWithoutRef, ReactNode } from "react";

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

export const Panel = ({ role, children }: PanelProps) => <div role={role}>{children}</div>;
