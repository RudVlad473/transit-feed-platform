import { PROJECT_SETTINGS } from "@/shared/config";

/**
 * Where the trails' playhead stands at `nowMs`, in the seconds of the trails' timeline: the newest
 * event time of the last snapshot minus PROJECT_SETTINGS.playhead.delay_seconds, carried forward by the wall-clock
 * time since that snapshot.
 *
 * Being behind the newest report, TripsLayer only interpolates between reports that have arrived:
 * nothing is extrapolated, and a vehicle silent for longer than the delay stays at its last report.
 */
export const trailPlayhead = (
    snapshot: { readonly newestEventSeconds: number | null; readonly takenAtMs: number },
    nowMs: number,
): number => {
    if (snapshot.newestEventSeconds === null) {
        return 0;
    }
    return (
        snapshot.newestEventSeconds -
        PROJECT_SETTINGS.playhead.delay_seconds +
        Math.max(0, nowMs - snapshot.takenAtMs) / 1000
    );
};
