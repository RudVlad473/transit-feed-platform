import { isNil } from "es-toolkit";

import { PROJECT_SETTINGS } from "@/shared/config";

/** What a snapshot says about the trails' timeline: the newest event time it holds and when it was taken. */
export type PlayheadAnchor = {
    readonly newestEventSeconds: number | null;
    readonly takenAtMs: number;
};

// How far the playhead's speed may leave real time while it closes on its target.
const MAX_SPEED_CORRECTION = 0.1;
// A target further off than this is a new timeline (a reconnect, a long hidden tab), not a burst.
const JUMP_SECONDS = 5;

export type Playhead = {
    /** Moves the playhead's target to the snapshot's; `at` closes on it by running a little faster or slower. */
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
    // Offsets between event time and the wall clock: where the playhead is, and where it should be.
    let offsetSeconds: number | null = null;
    let targetSeconds = 0;
    let previousMs: number | null = null;
    let latest = 0;
    return {
        anchor: (snapshot) => {
            if (isNil(snapshot.newestEventSeconds)) {
                return;
            }
            targetSeconds = snapshot.newestEventSeconds - delaySeconds - snapshot.takenAtMs / 1000;
            if (isNil(offsetSeconds) || Math.abs(targetSeconds - offsetSeconds) > JUMP_SECONDS) {
                offsetSeconds = targetSeconds;
                previousMs = snapshot.takenAtMs;
            }
        },
        at: (nowMs) => {
            if (isNil(offsetSeconds)) {
                return 0;
            }
            const elapsed = Math.max(0, nowMs - (previousMs ?? nowMs)) / 1000;
            previousMs = nowMs;
            const error = targetSeconds - offsetSeconds;
            const rate = Math.min(Math.abs(error) * ease, MAX_SPEED_CORRECTION);
            offsetSeconds += Math.sign(error) * Math.min(rate * elapsed, Math.abs(error));
            latest = Math.max(latest, nowMs / 1000 + offsetSeconds);
            return latest;
        },
    };
};
