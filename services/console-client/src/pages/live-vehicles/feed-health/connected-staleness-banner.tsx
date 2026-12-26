import { CURSOR_KIND } from "../history-cursor/cursor-kind";
import { useCursorStore } from "../history-cursor/cursor-store";
import { StalenessBanner } from "./staleness-banner";
import { useStaleness } from "./use-staleness";

export const ConnectedStalenessBanner = () => {
    const { isStale } = useStaleness();
    // A past picture is not the last positions, however quiet the Feed is.
    const target = useCursorStore((state) => state.target);

    return <StalenessBanner isUp={target.kind === CURSOR_KIND.LIVE && isStale} />;
};
