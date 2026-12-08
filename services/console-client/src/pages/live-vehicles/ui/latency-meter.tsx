import { PROJECT_SETTINGS } from "@/shared/config";

import { formatLatency } from "../lib/latency-window";
import { selectEventToScreenSeconds, selectIngestToScreenSeconds, useLatencyStore } from "../model/latency-store";

export const LatencyMeter = () => {
    const eventToScreen = formatLatency(useLatencyStore(selectEventToScreenSeconds));
    const ingestToScreen = formatLatency(useLatencyStore(selectIngestToScreenSeconds));
    const delay = String(PROJECT_SETTINGS.playhead.delay_seconds);

    return (
        <p className="m-0">
            {`Event to screen ${eventToScreen} · Received to screen ${ingestToScreen} (both include the ${delay} s playback delay)`}
        </p>
    );
};
