import { isNil } from "es-toolkit";
import type { ReactNode } from "react";

import { getHidablePartProps } from "./hidable-part";

export type PageOverlayProps = {
    /** The top left corner; on the phone the top row and what hangs under it. */
    readonly status: ReactNode;
    /** The top centre: the Staleness banner. */
    readonly notice?: ReactNode;
    /** Under it, in a past view, the past mark, which goes with the hidden interface. */
    readonly mark?: ReactNode;
    /** The top right corner: the map's controls, which hide themselves. */
    readonly controls?: ReactNode;
    /** The bottom, over its scrim: what moves the time cursor. Absent without a map. */
    readonly time?: ReactNode;
    /** The bottom right corner. */
    readonly attribution: ReactNode;
    /** Whether the status, the mark and the time's place are hidden. */
    readonly isHidden?: boolean;
};

/**
 * The places over the full-window map. A pointer goes through to the map everywhere but on the children of the
 * controls', the time's and the attribution's places.
 */
export const PageOverlay = ({
    status,
    notice,
    mark,
    controls,
    time,
    attribution,
    isHidden = false,
}: PageOverlayProps) => (
    <div className="pointer-events-none absolute inset-0 z-1">
        {/* Text lies straight on the map, so the corner under it is darkened. */}
        <div
            aria-hidden="true"
            {...getHidablePartProps(
                isHidden,
                "absolute inset-x-0 top-0 h-55 bg-status-scrim-narrow wide:right-auto wide:h-57.5 wide:w-155 wide:bg-status-scrim",
            )}
        />

        <div {...getHidablePartProps(isHidden, "absolute inset-x-4 top-3 wide:top-5 wide:right-auto wide:left-6")}>
            {status}
        </div>

        {/* One under another: the empty banner of a past view takes no room beside the past mark. */}
        <div className="absolute inset-x-4 top-34 flex flex-col items-center wide:top-5">
            {notice}

            {isNil(mark) ? null : <div {...getHidablePartProps(isHidden, "w-full")}>{mark}</div>}
        </div>

        <div className="absolute top-3 right-4 flex gap-2 *:pointer-events-auto wide:top-4">{controls}</div>

        {isNil(time) ? null : (
            <div
                {...getHidablePartProps(
                    isHidden,
                    "absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 bg-time-scrim-narrow px-4 pt-14 pb-15 *:pointer-events-auto wide:bg-time-scrim wide:px-6 wide:pt-16 wide:pb-10",
                )}
            >
                {time}
            </div>
        )}

        <div className="absolute right-0 bottom-0 *:pointer-events-auto">{attribution}</div>
    </div>
);
