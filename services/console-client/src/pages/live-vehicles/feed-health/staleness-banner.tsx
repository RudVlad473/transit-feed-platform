import { CURSOR_KIND } from "../history-cursor/cursor-kind";
import { useCursorStore } from "../history-cursor/cursor-store";
import { useStaleness } from "./use-staleness";

/*
 * The status region stays mounted and only its text comes and goes, so a screen reader announces the change.
 * No seconds inside it: they would be announced every second.
 */
export const StalenessBanner = () => {
    const { isStale } = useStaleness();
    // A past picture is not the last positions, however quiet the Feed is.
    const target = useCursorStore((state) => state.target);
    const isLive = target.kind === CURSOR_KIND.LIVE;

    return (
        <div role="status" className="absolute inset-x-0 top-14 z-1 mx-auto w-fit">
            {isLive && isStale ? (
                <p className="m-0 bg-page-surface px-3 py-1 text-page-ink">
                    Data is stale: the map shows the last positions
                </p>
            ) : null}
        </div>
    );
};
