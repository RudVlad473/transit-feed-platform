import { clsx } from "clsx";
import { type ReactNode, useEffectEvent, useLayoutEffect, useRef } from "react";

/**
 * Where a panel of the past view stands: over the middle of the map, clear of what the overlay holds around it. The
 * pointer goes through everywhere but on the panel. A panel can go with nothing pressed, so a place that goes with the
 * focus in it says so.
 */
export const PanelPlace = ({
    isHatched,
    onFocusLost,
    children,
}: {
    /** Whether the whole screen is hatched, for a moment nothing was recorded at. */
    readonly isHatched: boolean;
    /** The focus was in the place, which is going: the caller moves it. */
    readonly onFocusLost: () => void;
    readonly children: ReactNode;
}) => {
    const placeRef = useRef<HTMLDivElement>(null);
    const reportFocusLost = useEffectEvent(() => {
        onFocusLost();
    });
    // A layout effect's cleanup runs while the element is still on the page, and so still holds the focus.
    useLayoutEffect(() => {
        const place = placeRef.current;
        return () => {
            if (place?.contains(document.activeElement) === true) {
                reportFocusLost();
            }
        };
    }, []);

    return (
        <div
            ref={placeRef}
            data-panel-place={true}
            className={clsx("pointer-events-none absolute inset-0", isHatched && "bg-gap-screen-hatch")}
        >
            <div className="absolute inset-x-4 top-50 bottom-80.5 flex items-center justify-center wide:inset-0">
                <div className="pointer-events-auto flex w-full animate-rise justify-center">{children}</div>
            </div>
        </div>
    );
};
