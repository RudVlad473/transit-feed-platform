import { useSyncExternalStore } from "react";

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
