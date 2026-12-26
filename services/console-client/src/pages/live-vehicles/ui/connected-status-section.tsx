import { useStaleness } from "../feed-health/use-staleness";
import { CURSOR_KIND } from "../history-cursor/cursor-kind";
import { useCursorStore } from "../history-cursor/cursor-store";
import { selectEventToScreenSeconds, selectIngestToScreenSeconds, useLatencyStore } from "../latency/latency-store";
import { StatusSection } from "./status-section";

export const ConnectedStatusSection = () => {
    const staleness = useStaleness();
    const target = useCursorStore((state) => state.target);
    const eventToScreenSeconds = useLatencyStore(selectEventToScreenSeconds);
    const ingestToScreenSeconds = useLatencyStore(selectIngestToScreenSeconds);

    return (
        <StatusSection
            staleness={staleness}
            isPast={target.kind === CURSOR_KIND.PAST}
            eventToScreenSeconds={eventToScreenSeconds}
            ingestToScreenSeconds={ingestToScreenSeconds}
        />
    );
};
