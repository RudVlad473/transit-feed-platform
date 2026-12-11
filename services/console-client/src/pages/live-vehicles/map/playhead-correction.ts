/** How the trails' playhead corrects itself; its delay and ease are project.toml's [playhead]. */
export const PLAYHEAD_CORRECTION = {
    // How far the playhead's speed may leave real time while it closes on its target.
    MAX_SPEED_CHANGE: 0.1,
    // A target further off than this is a new timeline (a reconnect, a long hidden tab), not a burst.
    JUMP_SECONDS: 5,
} as const;
