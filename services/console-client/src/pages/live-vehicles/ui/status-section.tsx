import type { Staleness } from "../feed-health/staleness";
import type { LatencyAverages } from "../latency/latency-window";

export type StatusSectionProps = LatencyAverages & {
    readonly staleness: Staleness;
    /** Whether the page shows a past moment: the status then tells the live Feed's health and no latency. */
    readonly isPast: boolean;
};

export const StatusSection = ({ isPast }: StatusSectionProps) => (
    <section aria-label="Status" data-past={isPast}>
        <p role="status" />
    </section>
);
