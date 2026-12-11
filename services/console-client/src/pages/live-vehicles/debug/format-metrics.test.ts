import { describe, expect, it } from "vitest";

import { formatMetrics } from "./format-metrics";

const SAMPLE = {
    fps: 59.94,
    cpuTimePerFrame: 1.234,
    gpuTimePerFrame: 0.5,
    updateAttributesTime: 3.5,
    updateAttributesCount: 12,
};

describe("formatMetrics", () => {
    it("writes the five fields on one line", () => {
        const line = formatMetrics(SAMPLE);

        expect(line).toBe("fps 59.9 | cpu 1.23 ms/frame | gpu 0.50 ms/frame | attributes 12 in 3.50 ms");
    });

    it("reads a gpu time of 0 as n/a", () => {
        const line = formatMetrics({ ...SAMPLE, gpuTimePerFrame: 0 });

        expect(line).toContain("gpu n/a/frame");
    });

    it("keeps a small gpu time that is not 0", () => {
        const line = formatMetrics({ ...SAMPLE, gpuTimePerFrame: 0.004 });

        expect(line).toContain("gpu 0.00 ms/frame");
    });
});
