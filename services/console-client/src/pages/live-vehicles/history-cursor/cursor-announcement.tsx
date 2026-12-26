import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { useCursorStore } from "./cursor-store";
import { formatPastMoment } from "./format-cursor-moment";
import { PANEL_HEADINGS } from "./panel-headings";
import type { CursorStatus } from "./resolve-cursor-status";
import { useCursorStatus } from "./use-cursor-status";

/**
 * What is said of a change. Nothing that changes by itself is in it, such as the distance to now, which would be said
 * every second.
 */
const describeChange = (target: CursorTarget, status: CursorStatus): string => {
    if (target.kind === CURSOR_KIND.LIVE || status.kind === CURSOR_STATUS.LIVE) {
        return "";
    }
    if (status.kind === CURSOR_STATUS.LOADING) {
        return `Loading ${formatPastMoment(target)}`;
    }
    return status.kind === CURSOR_STATUS.SHOWN ? `Showing ${formatPastMoment(target)}` : PANEL_HEADINGS[status.kind];
};

/**
 * The one element that tells a screen reader of a change of what the cursor shows. The mark, the readout and the panels
 * are no live regions of their own. It stays on the page, so that what comes into it is announced.
 */
export const CursorAnnouncement = () => {
    const target = useCursorStore((state) => state.target);
    const status = useCursorStatus();

    return (
        <p role="status" className="sr-only">
            {describeChange(target, status)}
        </p>
    );
};
