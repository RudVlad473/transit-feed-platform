import { useSyncExternalStore } from "react";

import { toHelsinkiClock } from "./format-helsinki-time";

// Often enough that a new second is shown within a quarter of it.
const CHECK_MS = 250;

const subscribeToTicks = (onTick: () => void) => {
    const timer = setInterval(onTick, CHECK_MS);
    return () => {
        clearInterval(timer);
    };
};

/**
 * The present by `readNowMs`, in whole seconds. Only the component that shows it is rendered anew, once a second,
 * so the page and its map are not.
 */
export const usePresentTime = (readNowMs: () => number): number =>
    useSyncExternalStore(subscribeToTicks, () => Math.floor(readNowMs() / 1000) * 1000);

/** The Helsinki date of that present, which renders its component anew only when a day begins. */
export const usePresentDate = (readNowMs: () => number): string =>
    useSyncExternalStore(subscribeToTicks, () => toHelsinkiClock(readNowMs()).date);
