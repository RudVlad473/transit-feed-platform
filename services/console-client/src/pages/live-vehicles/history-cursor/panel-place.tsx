import { clsx } from "clsx";
import type { ReactNode } from "react";

/**
 * Where a panel of the past view stands: over the middle of the map, clear of what the overlay holds around it. The
 * pointer goes through everywhere but on the panel.
 */
export const PanelPlace = ({
    isHatched,
    children,
}: {
    /** Whether the whole screen is hatched, for a moment nothing was recorded at. */
    readonly isHatched: boolean;
    readonly children: ReactNode;
}) => (
    <div
        data-panel-place={true}
        className={clsx("pointer-events-none absolute inset-0", isHatched && "bg-gap-screen-hatch")}
    >
        <div className="absolute inset-x-4 top-50 bottom-80.5 flex items-center justify-center wide:inset-0">
            <div className="pointer-events-auto flex w-full animate-rise justify-center">{children}</div>
        </div>
    </div>
);
