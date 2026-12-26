import { clsx } from "clsx";
import { isNil } from "es-toolkit";

import { formatDistanceBeforeNow } from "./format-helsinki-time";
import { usePresentTime } from "./use-present-time";

export type PastDistanceProps = {
    readonly readNowMs: () => number;
    /** The moment's instant; null for a typed time, which has none until its answer. */
    readonly atMs: number | null;
    readonly isLoading: boolean;
};

/** How far before now the shown moment lies, counted on once a second. */
export const PastDistance = ({ readNowMs, atMs, isLoading }: PastDistanceProps) => {
    const presentMs = usePresentTime(readNowMs);

    return (
        <p className={clsx("text-title font-medium text-past-text tabular-nums", isLoading && "animate-skeleton")}>
            {/* The line keeps its height, so that nothing moves when the instant comes. */}
            {isNil(atMs) ? "\u00A0" : formatDistanceBeforeNow(atMs, presentMs)}
        </p>
    );
};
