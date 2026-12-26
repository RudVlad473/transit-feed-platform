import { clsx } from "clsx";

import { formatDistanceBeforeNow } from "./format-helsinki-time";
import { usePresentTime } from "./use-present-time";

export type PastDistanceProps = {
    readonly readNowMs: () => number;
    /** The moment's instant. */
    readonly atMs: number;
    readonly isLoading: boolean;
};

/** How far before now the shown moment lies, counted on once a second. */
export const PastDistance = ({ readNowMs, atMs, isLoading }: PastDistanceProps) => {
    const presentMs = usePresentTime(readNowMs);

    return (
        <p className={clsx("text-title font-medium text-past-text tabular-nums", isLoading && "animate-skeleton")}>
            {formatDistanceBeforeNow(atMs, presentMs)}
        </p>
    );
};
