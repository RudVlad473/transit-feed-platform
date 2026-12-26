import type { ReactNode } from "react";

export type PageOverlayProps = {
    /** The top left corner; on the phone the top row and what hangs under it. */
    readonly status: ReactNode;
    /** The top centre: the Staleness banner, later the past mark. */
    readonly notice?: ReactNode;
    /** The top right corner: the map's controls. */
    readonly controls?: ReactNode;
    /** The bottom, over its scrim: what moves the time cursor. Absent without a map. */
    readonly time?: ReactNode;
    /** The bottom right corner. */
    readonly attribution: ReactNode;
};

export const PageOverlay = ({ status, notice, controls, time, attribution }: PageOverlayProps) => (
    <div>
        {status}

        {notice}

        {controls}

        {time}

        {attribution}
    </div>
);
