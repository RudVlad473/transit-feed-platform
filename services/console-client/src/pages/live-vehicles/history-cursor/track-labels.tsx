import type { CursorTrack } from "./cursor-track";
import { formatHelsinkiWeekday, formatTrackStart } from "./format-helsinki-time";

/**
 * Where the track begins and the days that start on it, under the track. The phone shows the weekday alone. Each
 * label stands between its own mark and the next: one that does not fit there wraps under the empty span before it,
 * out of the row's height, and is cut off.
 */
export const TrackLabels = ({ track }: { readonly track: CursorTrack }) => {
    const labels = [
        {
            atMs: track.startMs,
            fraction: 0,
            className: "hidden wide:inline",
            content: <>{formatTrackStart(track.startMs)}</>,
        },
        ...track.ticks.map((tick) => ({
            atMs: tick.atMs,
            fraction: tick.fraction,
            className: "pl-0.75 wide:pl-1",
            content: (
                <>
                    <span className="hidden wide:inline">{tick.label}</span>

                    <span className="wide:hidden">{formatHelsinkiWeekday(tick.atMs)}</span>
                </>
            ),
        })),
    ];

    return (
        <div
            data-day-labels=""
            aria-hidden="true"
            className="relative h-3.5 overflow-hidden text-caption text-ink-dim tabular-nums wide:mt-1"
        >
            {labels.map(({ atMs, fraction, className, content }, index) => (
                <span
                    key={atMs}
                    className="absolute top-0 flex h-3.5 flex-wrap overflow-hidden"
                    style={{
                        left: `${String(fraction * 100)}%`,
                        width: `${String(((labels[index + 1]?.fraction ?? 1) - fraction) * 100)}%`,
                    }}
                >
                    <span className="h-3.5" />

                    <span data-label="" className={`whitespace-nowrap ${className}`}>
                        {content}
                    </span>
                </span>
            ))}
        </div>
    );
};
