import { isNil, sumBy } from "es-toolkit";

import type { LiveReport } from "@/entities/vehicle";

import { LATENCY_AVERAGING } from "./latency-averaging";

/** Each is null when no report was counted in the last `LATENCY_AVERAGING.WINDOW_SECONDS`. */
export type LatencyAverages = {
    readonly eventToScreenSeconds: number | null;
    readonly ingestToScreenSeconds: number | null;
};

export type LatencyWindow = {
    /** Holds the reports until the playhead reaches their event seconds. */
    readonly addReports: (reports: readonly LiveReport[]) => void;
    /**
     * Counts each held report the playhead has reached, with its lateness, as on screen at `serverNowMs`.
     * With no server time those reports are dropped: counted later, they would carry a wait the viewer
     * did not have.
     */
    readonly recordFrame: (playheadSeconds: number, serverNowMs: number | null) => void;
    readonly averages: (serverNowMs: number) => LatencyAverages;
    /**
     * Discards everything, for a tab that was hidden, and also the next batch added: the stream holds
     * reports until its timer runs, which a browser slows in a hidden tab.
     */
    readonly reset: () => void;
    /** Discards everything, and takes no reports until `resume`: the map shows no live report meanwhile. */
    readonly pause: () => void;
    readonly resume: () => void;
};

/** The sums of the reports counted in one second of server time. */
type Bucket = {
    readonly eventToScreenMs: number;
    readonly ingestToScreenMs: number;
    readonly count: number;
};

const EMPTY_BUCKET: Bucket = { eventToScreenMs: 0, ingestToScreenMs: 0, count: 0 };

const getSecond = (ms: number): number => Math.floor(ms / 1000);

export const createLatencyWindow = (): LatencyWindow => {
    // Ascending by event seconds, so a frame only has to look at the front.
    let pending: LiveReport[] = [];
    let skipsNextBatch = false;
    let isPaused = false;
    const buckets = new Map<number, Bucket>();

    const count = (reports: readonly LiveReport[], serverNowMs: number): void => {
        const second = getSecond(serverNowMs);
        const held = buckets.get(second) ?? EMPTY_BUCKET;
        buckets.set(second, {
            eventToScreenMs: held.eventToScreenMs + sumBy(reports, (report) => serverNowMs - report.eventMs),
            ingestToScreenMs: held.ingestToScreenMs + sumBy(reports, (report) => serverNowMs - report.ingestMs),
            count: held.count + reports.length,
        });
        for (const key of buckets.keys()) {
            if (key <= second - LATENCY_AVERAGING.WINDOW_SECONDS) {
                buckets.delete(key);
            }
        }
    };

    return {
        addReports: (reports) => {
            if (isPaused) {
                return;
            }
            if (skipsNextBatch) {
                skipsNextBatch = false;
                return;
            }
            pending = [...pending, ...reports].sort((a, b) => a.eventSeconds - b.eventSeconds);
        },
        recordFrame: (playheadSeconds, serverNowMs) => {
            const firstAhead = pending.findIndex((report) => report.eventSeconds > playheadSeconds);
            const reached = firstAhead === -1 ? pending.length : firstAhead;
            if (reached === 0) {
                return;
            }
            const shown = pending.splice(0, reached);
            if (!isNil(serverNowMs)) {
                count(shown, serverNowMs);
            }
        },
        averages: (serverNowMs) => {
            const oldest = getSecond(serverNowMs) - LATENCY_AVERAGING.WINDOW_SECONDS;
            const recent = [...buckets].filter(([second]) => second > oldest).map(([, bucket]) => bucket);
            const reports = sumBy(recent, (bucket) => bucket.count);
            if (reports === 0) {
                return { eventToScreenSeconds: null, ingestToScreenSeconds: null };
            }
            return {
                eventToScreenSeconds: sumBy(recent, (bucket) => bucket.eventToScreenMs) / reports / 1000,
                ingestToScreenSeconds: sumBy(recent, (bucket) => bucket.ingestToScreenMs) / reports / 1000,
            };
        },
        reset: () => {
            pending = [];
            skipsNextBatch = true;
            buckets.clear();
        },
        pause: () => {
            isPaused = true;
            pending = [];
            buckets.clear();
        },
        resume: () => {
            isPaused = false;
        },
    };
};

export const formatLatency = (seconds: number | null): string => (isNil(seconds) ? "–" : `${seconds.toFixed(1)} s`);
