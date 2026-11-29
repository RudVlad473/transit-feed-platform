import { describe, expect, it } from "vitest";

import { isMetricsRequested } from "./metrics-flag";

describe("isMetricsRequested", () => {
    it.each(["?metrics", "?metrics=1", "?a=b&metrics", "metrics"])("is on for %j", (search) => {
        expect(isMetricsRequested(search)).toBe(true);
    });

    it.each(["", "?", "?metric", "?metricsx=1", "?a=metrics"])("is off for %j", (search) => {
        expect(isMetricsRequested(search)).toBe(false);
    });
});
