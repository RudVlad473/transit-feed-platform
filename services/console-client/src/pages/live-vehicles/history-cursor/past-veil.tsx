import { clsx } from "clsx";

import { CURSOR_STATUS } from "./cursor-status-kind";
import { isUnanswered } from "./resolve-cursor-status";
import { useCursorStatus } from "./use-cursor-status";

/**
 * What lies between the map and the controls in a past view: the past's tint, and while a moment's picture is still to
 * come the dim that breathes under a passing sheen. Only opacity and transform change, so it costs the compositor and
 * not the map's canvas.
 */
export const PastVeil = () => {
    const status = useCursorStatus();
    const isPast = status.kind !== CURSOR_STATUS.LIVE;
    const isLoading = isUnanswered(status);

    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
                data-veil="loading"
                className={clsx(
                    "absolute inset-0 transition-opacity duration-500",
                    isLoading ? "opacity-100" : "opacity-0",
                )}
            >
                <div className={clsx("absolute inset-0 bg-canvas/55", isLoading && "animate-breathe")} />

                <div
                    className={clsx(
                        "absolute inset-y-0 -left-2/5 w-9/5 bg-loading-sheen",
                        isLoading && "animate-sheen",
                    )}
                />
            </div>

            <div
                data-veil="tint"
                className={clsx(
                    "absolute inset-0 bg-past-vignette-narrow transition-opacity duration-500 wide:bg-past-vignette",
                    isPast ? "opacity-100" : "opacity-0",
                )}
            />
        </div>
    );
};
