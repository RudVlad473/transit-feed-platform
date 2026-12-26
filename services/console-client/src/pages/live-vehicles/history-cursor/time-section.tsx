import type { ReactNode } from "react";

export type TimeSectionProps = {
    readonly readNowMs: () => number;
    /** What stands over the track: the vehicles' legend at the left, the trail's length at the right. */
    readonly legend: ReactNode;
    readonly trail: ReactNode;
};

export const TimeSection = (_props: TimeSectionProps) => <section aria-label="Time" />;
