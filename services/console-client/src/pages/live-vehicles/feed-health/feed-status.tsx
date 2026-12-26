import { clsx } from "clsx";

import { FEED_STATE } from "./feed-state";
import type { Staleness } from "./staleness";

/**
 * The live Feed's health in a word, and beside it how old its newest data is. In a past view the word names the live
 * Feed, since the map beside it shows something else.
 */
export const FeedStatus = ({ staleness, isPast }: { readonly staleness: Staleness; readonly isPast: boolean }) => {
    const { kind, isStale, labelSeconds } = staleness;
    const hasData = kind === FEED_STATE.REPORTING;
    // With nothing received yet there is nothing to call old.
    const isOld = hasData && isStale;
    const isFresh = hasData && !isStale;
    const getWord = () => {
        if (!hasData) {
            return "No data yet";
        }
        if (isOld) {
            return isPast ? "Live feed stale" : "Stale";
        }
        return isPast ? "Live feed OK" : "Live";
    };

    return (
        <div className="flex h-5 items-center gap-2">
            {/* The word alone is announced: seconds in here would be spoken every second. */}
            <p role="status" className="flex items-center gap-2 font-medium">
                <span
                    aria-hidden="true"
                    className={clsx(
                        "size-1.75 shrink-0 rounded-sharp",
                        !hasData && "border border-ink-faint",
                        isOld && "bg-stale",
                        isFresh && "bg-live",
                        isFresh && !isPast && "animate-pulse",
                    )}
                />

                <span className={clsx(!hasData && "text-ink-soft", isOld && "text-stale")}>{getWord()}</span>
            </p>

            {hasData ? <p className="text-ink-soft">{`Last data ${String(labelSeconds)} s ago`}</p> : null}
        </div>
    );
};
