export const REPORT_PLACEMENT = {
    // Close enough in time and distance to join into one trail (project.toml's [trail] limits).
    STEP_SECONDS: 2,
    STEP_LATITUDE: 0.0005,
    FIRST_LATITUDE: 60.17,
    FIRST_LONGITUDE: 24.94,
    LONGITUDE_BETWEEN_MOVEMENTS: 0.002,
    // Every movement ends this long before the publish start, so a sentinel published after it is newer.
    NEWEST_SECONDS_BEFORE_START: 4,
} as const;
