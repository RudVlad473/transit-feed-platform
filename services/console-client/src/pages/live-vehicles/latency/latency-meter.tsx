import { PROJECT_SETTINGS } from "@/shared/config";

import { LATENCY_AVERAGING } from "./latency-averaging";
import { formatLatency, type LatencyAverages } from "./latency-window";

/** The two latencies of the live map, or in a past view why there are none. */
export const LatencyMeter = ({
    isPast,
    eventToScreenSeconds,
    ingestToScreenSeconds,
}: LatencyAverages & { readonly isPast: boolean }) => {
    if (isPast) {
        return (
            <div className="flex flex-col text-label wide:gap-1">
                <p className="text-ink-soft">Latency applies to the live view only.</p>

                <p className="text-ink-faint">Back to live resumes it.</p>
            </div>
        );
    }

    const window = String(LATENCY_AVERAGING.WINDOW_SECONDS);
    const delay = String(PROJECT_SETTINGS.playhead.delay_seconds);

    return (
        <div className="flex flex-col text-label wide:gap-1">
            <p className="text-ink-soft">
                {`Event to screen ${formatLatency(eventToScreenSeconds)} · Received to screen ${formatLatency(ingestToScreenSeconds)}`}
            </p>

            {/* A report the playhead has already passed is drawn at once, without the delay. */}
            <p className="text-ink-faint">
                {`Averages over ${window} s. Both include the ${delay} s playback delay, except for a report that arrives after it.`}
            </p>
        </div>
    );
};
