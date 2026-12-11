/** How many movements, reports and repeats a generated scenario holds. */
export const SCENARIO_SIZE = {
    MAX_MOVEMENTS: 3,
    MIN_REPORTS: 2,
    MAX_REPORTS: 4,
    // The fewest reports in which a repeat can be late and still have a newer report after it.
    MIN_REPORTS_FOR_LATE_REPEAT: 3,
    MAX_REPEATS: 2,
} as const;
