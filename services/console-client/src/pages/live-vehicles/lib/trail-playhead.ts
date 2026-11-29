import { PROJECT_SETTINGS } from "@/shared/config";

/** What a snapshot says about the trails' timeline: the newest event time it holds and when it was taken. */
export type PlayheadAnchor = {
    readonly newestEventSeconds: number | null;
    readonly takenAtMs: number;
};

export type Playhead = {
    /** Moves the playhead's target to the snapshot's: a share of the correction now, the rest with later snapshots. */
    readonly anchor: (snapshot: PlayheadAnchor) => void;
    /** Where the playhead stands at `nowMs`, in the seconds of the trails' timeline. Never earlier than before. */
    readonly at: (nowMs: number) => number;
};

/**
 * The trails' playhead: the newest event time minus project.toml's playhead.delay_seconds, carried
 * forward by the wall clock. Being behind the newest report, TripsLayer only interpolates between
 * reports that have arrived: nothing is extrapolated, and a vehicle silent for longer than the delay
 * stays at its last report.
 *
 * The newest event time does not advance by exactly the wall-clock second between two snapshots (the
 * messages arrive in bursts), so taking each snapshot's value at face value moved every trail head
 * by the difference at once, a step a second. The playhead keeps the offset between event time and the
 * wall clock and moves that offset a share (`playhead.ease`) of the way to each snapshot's, so a burst
 * is absorbed over several seconds, and it never runs backwards.
 */
export const createPlayhead = ({ delay_seconds: delaySeconds, ease } = PROJECT_SETTINGS.playhead): Playhead => {
    let offsetSeconds: number | null = null;
    let latest = 0;
    return {
        anchor: (snapshot) => {
            if (snapshot.newestEventSeconds === null) {
                return;
            }
            const target = snapshot.newestEventSeconds - delaySeconds - snapshot.takenAtMs / 1000;
            offsetSeconds = offsetSeconds === null ? target : offsetSeconds + (target - offsetSeconds) * ease;
        },
        at: (nowMs) => {
            if (offsetSeconds === null) {
                return 0;
            }
            latest = Math.max(latest, nowMs / 1000 + offsetSeconds);
            return latest;
        },
    };
};
