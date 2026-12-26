import { CURSOR_LIMITS } from "./cursor-limits";

/** The steps the cursor's buttons take, with the labels and accessible names of the design. */
export const CURSOR_STEPS = {
    BACK: [
        { stepMs: -CURSOR_LIMITS.LONG_STEP_MS, label: "−1 h", name: "Back 1 hour" },
        { stepMs: -CURSOR_LIMITS.MIDDLE_STEP_MS, label: "−1 min", name: "Back 1 minute" },
        { stepMs: -CURSOR_LIMITS.SHORT_STEP_MS, label: "−10 s", name: "Back 10 seconds" },
    ],
    FORWARD: [
        { stepMs: CURSOR_LIMITS.SHORT_STEP_MS, label: "+10 s", name: "Forward 10 seconds" },
        { stepMs: CURSOR_LIMITS.MIDDLE_STEP_MS, label: "+1 min", name: "Forward 1 minute" },
        { stepMs: CURSOR_LIMITS.LONG_STEP_MS, label: "+1 h", name: "Forward 1 hour" },
    ],
} as const;
