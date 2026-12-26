import { FeedStatus } from "../feed-health/feed-status";
import type { Staleness } from "../feed-health/staleness";
import { LatencyMeter } from "../latency/latency-meter";
import type { LatencyAverages } from "../latency/latency-window";

export type StatusSectionProps = LatencyAverages & {
    readonly staleness: Staleness;
    /** Whether the page shows a past moment: the status then tells the live Feed's health and no latency. */
    readonly isPast: boolean;
};

export const StatusSection = ({
    staleness,
    isPast,
    eventToScreenSeconds,
    ingestToScreenSeconds,
}: StatusSectionProps) => (
    <section
        aria-label="Status"
        className="flex flex-col gap-0.5 text-body text-ink text-shadow-over-map wide:max-w-90 wide:gap-1"
    >
        {/* On the phone a row of its own, as high as the map's controls beside it. */}
        <h1 className="flex h-11 items-center text-title font-semibold wide:mb-1 wide:h-5">HSL live vehicles</h1>

        <FeedStatus staleness={staleness} isPast={isPast} />

        <LatencyMeter
            isPast={isPast}
            eventToScreenSeconds={eventToScreenSeconds}
            ingestToScreenSeconds={ingestToScreenSeconds}
        />
    </section>
);
