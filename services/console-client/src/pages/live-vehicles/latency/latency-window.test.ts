import { describe, expect, it } from "vitest";

import { createPlayhead } from "../map/trail-playhead";
import { createLatencyWindow, formatLatency } from "./latency-window";

const REPORT = { eventSeconds: 5, eventMs: 1000, ingestMs: 2000 };
const NO_AVERAGES = { eventToScreenSeconds: null, ingestToScreenSeconds: null };

describe("createLatencyWindow", () => {
    it("states no average before any report is counted", () => {
        const window = createLatencyWindow();

        const averages = window.averages(9000);

        expect(averages).toEqual(NO_AVERAGES);
    });

    it("leaves a report uncounted while the playhead is before its event seconds", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);

        window.recordFrame(4.9, 9000);

        expect(window.averages(9000)).toEqual(NO_AVERAGES);
    });

    it("counts a report on the frame the playhead reaches its event seconds exactly", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 8, ingestToScreenSeconds: 7 });
    });

    it("counts a late report with its lateness", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);

        window.recordFrame(60, 31_000);

        expect(window.averages(31_000)).toEqual({ eventToScreenSeconds: 30, ingestToScreenSeconds: 29 });
    });

    it("counts both reports of equal event seconds on one frame", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT, { eventSeconds: 5, eventMs: 3000, ingestMs: 6000 }]);

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 7, ingestToScreenSeconds: 5 });
    });

    it("counts a report once although later frames pass its event seconds again", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);
        window.recordFrame(5, 9000);
        window.addReports([{ eventSeconds: 6, eventMs: 9000, ingestMs: 9000 }]);

        window.recordFrame(6, 11_000);

        // (8 + 2) / 2 and (7 + 2) / 2; a second count of the first report would move both.
        expect(window.averages(11_000)).toEqual({ eventToScreenSeconds: 5, ingestToScreenSeconds: 4.5 });
    });

    it("counts a report added after one with later event seconds as soon as the playhead has passed it", () => {
        const window = createLatencyWindow();
        window.addReports([{ eventSeconds: 20, eventMs: 8000, ingestMs: 8000 }]);
        window.addReports([REPORT]);

        window.recordFrame(10, 9000);

        expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 8, ingestToScreenSeconds: 7 });
    });

    describe("with the shared playhead, which follows the newest event time of any vehicle", () => {
        const PLAYHEAD_SETTINGS = { delay_seconds: 3, ease: 0.2 };

        it("counts a report the playhead has already passed without the playback delay", () => {
            const playhead = createPlayhead(PLAYHEAD_SETTINGS);
            const window = createLatencyWindow();
            // Another vehicle's report, event time 20 s, received at wall clock 1 s: the playhead stands at 17.
            playhead.anchor({ newestEventSeconds: 20, takenAtMs: 1000 });
            // This vehicle's report is late.
            window.addReports([{ eventSeconds: 10, eventMs: 10_000, ingestMs: 24_000 }]);

            window.recordFrame(playhead.at(1000), 25_000);

            // Ingest to screen is the 1 s since ingest, with none of the 3 s delay; event to screen is 25 - 10.
            expect(window.averages(25_000)).toEqual({ eventToScreenSeconds: 15, ingestToScreenSeconds: 1 });
        });

        it("counts a report the playhead has not reached only after the playback delay", () => {
            const playhead = createPlayhead(PLAYHEAD_SETTINGS);
            const window = createLatencyWindow();
            // Event time 10 s, received at wall clock 1 s (25 s of server time): the playhead stands at 7.
            playhead.anchor({ newestEventSeconds: 10, takenAtMs: 1000 });
            window.addReports([{ eventSeconds: 10, eventMs: 10_000, ingestMs: 25_000 }]);
            window.recordFrame(playhead.at(1000), 25_000);

            window.recordFrame(playhead.at(4000), 28_000);

            // The playhead reaches 10 when the wall clock has gone 3 s on: 3 s since ingest, the delay in full.
            expect(window.averages(28_000)).toEqual({ eventToScreenSeconds: 18, ingestToScreenSeconds: 3 });
        });
    });

    it("keeps a report in the averages 59 s after the second it was counted in", () => {
        const window = createLatencyWindow();
        window.addReports([{ eventSeconds: 5, eventMs: 0, ingestMs: 0 }]);
        window.recordFrame(5, 1000);

        const averages = window.averages(60_999);

        expect(averages).toEqual({ eventToScreenSeconds: 1, ingestToScreenSeconds: 1 });
    });

    it("drops a report from the averages 60 s after it was counted", () => {
        const window = createLatencyWindow();
        window.addReports([{ eventSeconds: 5, eventMs: 0, ingestMs: 0 }]);
        window.recordFrame(5, 1000);

        const averages = window.averages(61_001);

        expect(averages).toEqual(NO_AVERAGES);
    });

    it("never counts a report shown while the server time is unknown", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);
        window.recordFrame(5, null);

        window.recordFrame(6, 9000);

        expect(window.averages(9000)).toEqual(NO_AVERAGES);
    });

    it("keeps a report not yet shown when a frame has no server time", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);
        window.recordFrame(4, null);

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 8, ingestToScreenSeconds: 7 });
    });

    it("drops the counted reports on reset", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);
        window.recordFrame(5, 9000);

        window.reset();

        expect(window.averages(9000)).toEqual(NO_AVERAGES);
    });

    it("drops the pending reports on reset", () => {
        const window = createLatencyWindow();
        window.addReports([REPORT]);
        window.reset();

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual(NO_AVERAGES);
    });

    it("drops the first batch added after a reset, which waited while the tab was hidden", () => {
        const window = createLatencyWindow();
        window.reset();
        window.addReports([REPORT]);

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual(NO_AVERAGES);
    });

    it("counts the second batch added after a reset", () => {
        const window = createLatencyWindow();
        window.reset();
        window.addReports([]);
        window.addReports([REPORT]);

        window.recordFrame(5, 9000);

        expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 8, ingestToScreenSeconds: 7 });
    });

    // Paused while the map shows a past moment, whose reports say nothing about latency.
    describe("paused", () => {
        it("states no average, though a report was counted before", () => {
            const window = createLatencyWindow();
            window.addReports([REPORT]);
            window.recordFrame(5, 9000);

            window.pause();

            expect(window.averages(9000)).toEqual(NO_AVERAGES);
        });

        it("never counts a report held from before the pause, which would carry the whole pause", () => {
            const window = createLatencyWindow();
            window.addReports([REPORT]);
            window.pause();
            window.resume();

            window.recordFrame(5, 9000);

            expect(window.averages(9000)).toEqual(NO_AVERAGES);
        });

        it("holds no report added during the pause", () => {
            const window = createLatencyWindow();
            window.pause();
            window.addReports([REPORT]);
            window.resume();

            window.recordFrame(5, 9000);

            expect(window.averages(9000)).toEqual(NO_AVERAGES);
        });

        it("counts the reports added after it resumes", () => {
            const window = createLatencyWindow();
            window.pause();
            window.resume();
            window.addReports([REPORT]);

            window.recordFrame(5, 9000);

            expect(window.averages(9000)).toEqual({ eventToScreenSeconds: 8, ingestToScreenSeconds: 7 });
        });
    });
});

describe("formatLatency", () => {
    it("gives a dash for a missing figure", () => {
        const text = formatLatency(null);

        expect(text).toBe("–");
    });

    it("gives one decimal and the unit for a figure", () => {
        const text = formatLatency(7.44);

        expect(text).toBe("7.4 s");
    });
});
