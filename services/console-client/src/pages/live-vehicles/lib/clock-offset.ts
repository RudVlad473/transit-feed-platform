import { minBy } from "es-toolkit";

export type ClockSample = {
    /** The server's clock minus the browser's. */
    readonly offsetMs: number;
    readonly roundTripMs: number;
};

/**
 * One sample by Cristian's algorithm: the server's clock was read half-way through the round trip.
 *
 * `t0Ms` and `t1Ms` are the browser's clock before the request and after the answer.
 */
export const calculateClockSample = (t0Ms: number, serverMs: number, t1Ms: number): ClockSample => ({
    offsetMs: serverMs - (t0Ms + t1Ms) / 2,
    roundTripMs: t1Ms - t0Ms,
});

/** The sample with the smallest round trip, whose offset has the narrowest error; null for none. */
export const selectBestSample = <T extends ClockSample>(samples: readonly T[]): T | null =>
    minBy(samples, (sample) => sample.roundTripMs) ?? null;
