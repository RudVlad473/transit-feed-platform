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
 * The trails' playhead: a delayed, eased clock over event time that never runs backwards.
 *
 * Why it is delayed and eased: docs/engineering-practices/PERFORMANCE.md, "The trail playhead".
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
