/** The steps the cursor's buttons take, with the labels and accessible names of the design. */
export const CURSOR_STEPS = {
    BACK: [
        { stepMs: -3_600_000, label: "−1 h", name: "Back 1 hour" },
        { stepMs: -60_000, label: "−1 min", name: "Back 1 minute" },
        { stepMs: -10_000, label: "−10 s", name: "Back 10 seconds" },
    ],
    FORWARD: [
        { stepMs: 10_000, label: "+10 s", name: "Forward 10 seconds" },
        { stepMs: 60_000, label: "+1 min", name: "Forward 1 minute" },
        { stepMs: 3_600_000, label: "+1 h", name: "Forward 1 hour" },
    ],
} as const;
