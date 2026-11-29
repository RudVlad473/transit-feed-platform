import { describe, expect, it } from "vitest";

import { PROJECT_SETTINGS } from "./project-settings";

describe("PROJECT_SETTINGS", () => {
    /*
     * A key misspelt in project.toml reaches the page as undefined and turns every trail time into NaN
     * without an error, so each key the client reads must arrive as a positive number.
     */
    it.each(Object.entries({ ...PROJECT_SETTINGS.trail, ...PROJECT_SETTINGS.playhead }))(
        "carries %s as a positive number",
        (_key, value) => {
            expect(typeof value).toBe("number");
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThan(0);
        },
    );

    it("carries every key the client reads", () => {
        expect(Object.keys(PROJECT_SETTINGS.trail).sort()).toEqual([
            "max_event_ahead_seconds",
            "max_gap_seconds",
            "max_points",
            "max_speed_ms",
            "seconds",
        ]);
        expect(Object.keys(PROJECT_SETTINGS.playhead)).toEqual(["delay_seconds"]);
    });
});
