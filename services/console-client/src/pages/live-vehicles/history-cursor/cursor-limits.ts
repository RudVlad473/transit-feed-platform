import { PROJECT_SETTINGS } from "@/shared/config";

export const CURSOR_LIMITS = {
    /** What the track spans, back from the present: the days the history is kept. */
    SPAN_MS: PROJECT_SETTINGS.history.days * 86_400_000,
    /*
     * How far past the history's start a move to the start goes. That start moves forward with the present, so it
     * moves on while the picture is asked for.
     */
    START_MARGIN_MS: 60_000,
    /*
     * How old a moment can be and still be on its way into the history: about 143 s at worst, by the arithmetic of
     * ADR-tech-0023, "The band", rounded up.
     */
    LONGEST_RECORDING_LAG_MS: 180_000,
    SHORT_STEP_MS: 10_000,
    MIDDLE_STEP_MS: 60_000,
    LONG_STEP_MS: 3_600_000,
} as const;
