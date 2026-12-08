import { isNil } from "es-toolkit";
import { useEffect } from "react";

import { CLOCK_SYNC } from "../config/clock-sync";
import { useServerClockStore } from "../model/server-clock-store";
import { fetchServerTime } from "./fetch-server-time";

/**
 * Keeps the server clock store fed: a few samples one after another at mount, so that one slow answer does
 * not set the offset, then one at every interval.
 */
export const useServerClockSync = (): void => {
    const receiveClockSample = useServerClockStore((state) => state.receiveClockSample);

    useEffect(() => {
        let isStopped = false;
        const takeSample = async (): Promise<void> => {
            const sample = await fetchServerTime();
            if (!isStopped && !isNil(sample)) {
                receiveClockSample(sample, Date.now());
            }
        };
        const takeFirstSamples = async (): Promise<void> => {
            for (let taken = 0; taken < CLOCK_SYNC.FIRST_SAMPLES && !isStopped; taken += 1) {
                await takeSample();
            }
        };
        void takeFirstSamples();
        const interval = setInterval(() => void takeSample(), CLOCK_SYNC.INTERVAL_MS);
        return () => {
            isStopped = true;
            clearInterval(interval);
        };
    }, [receiveClockSample]);
};
