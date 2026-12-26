import { clamp, isNil } from "es-toolkit";
import type { KeyboardEvent, Ref } from "react";

import { Slider } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_LIMITS } from "./cursor-limits";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { useCursorStore } from "./cursor-store";
import { calculateCursorTrack } from "./cursor-track";
import { formatCursorMoment } from "./format-cursor-moment";
import { resolveCursorKey } from "./move-cursor";
import { useRecordingHistoryStore } from "./recording-history-store";
import { resolvePastInstant } from "./resolve-past-instant";
import { TrackLabels } from "./track-labels";
import { usePresentTime } from "./use-present-time";

export type TimeTrackProps = {
    readonly readNowMs: () => number;
    /** Where the drag in progress has got to; null while there is none. The owner keeps it, for the readout too. */
    readonly draggedTarget: CursorTarget | null;
    readonly onDrag: (target: CursorTarget | null) => void;
    /** For moving the focus to the track. */
    readonly inputRef?: Ref<HTMLInputElement>;
};

const SPAN_SECONDS = CURSOR_LIMITS.SPAN_MS / 1000;

const toPercent = (fraction: number) => `${String(fraction * 100)}%`;

/**
 * The last days as a slider, with its midnights and the stretches nothing was recorded in. A drag moves only the
 * thumb and the owner's `draggedTarget`; the cursor moves, and its moment is asked for, on the release or on a key.
 */
export const TimeTrack = ({ readNowMs, draggedTarget, onDrag, inputRef }: TimeTrackProps) => {
    const size = useIsWide() ? "regular" : "touch";
    const target = useCursorStore((state) => state.target);
    const move = useCursorStore((state) => state.move);
    const history = useRecordingHistoryStore((state) => state.history);
    const presentMs = usePresentTime(readNowMs);
    const track = calculateCursorTrack(presentMs, history);
    const shown = draggedTarget ?? target;
    const isLive = shown.kind === CURSOR_KIND.LIVE;
    const moment = formatCursorMoment(shown, presentMs);
    const valueText = isLive ? `Live, ${moment}` : moment;

    const seconds =
        shown.kind === CURSOR_KIND.LIVE
            ? SPAN_SECONDS
            : clamp(Math.round((resolvePastInstant(shown) - track.startMs) / 1000), 0, SPAN_SECONDS);

    const toTarget = (value: number): CursorTarget =>
        value >= SPAN_SECONDS
            ? { kind: CURSOR_KIND.LIVE }
            : { kind: CURSOR_KIND.PAST, atMs: track.startMs + value * 1000 };
    const handleValueChange = (value: number) => {
        onDrag(toTarget(value));
    };
    const handleValueCommitted = (value: number) => {
        /*
         * What the readout showed: the track's start has moved on under a thumb held still. A change that was
         * no drag, such as a screen reader's, has not been drawn yet, so its value is read now.
         */
        const released = draggedTarget ?? toTarget(value);
        move(
            "atMs" in released ? { kind: CURSOR_MOVE.TO, atMs: released.atMs } : { kind: CURSOR_MOVE.LIVE },
            readNowMs(),
        );
        onDrag(null);
    };
    const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
        const asked = resolveCursorKey(event);
        if (isNil(asked)) {
            return false;
        }
        move(asked, readNowMs());
        return true;
    };

    return (
        <div className="group relative">
            <p
                className={
                    "pointer-events-none invisible absolute -top-17 left-1/2 hidden -translate-x-1/2 rounded-mark " +
                    "bg-panel px-2.5 py-1 text-label whitespace-nowrap text-ink-muted " +
                    "group-has-focus-visible:visible wide:block"
                }
            >
                ← → 10 s · Shift + ← → 1 min · Page Up / Down 1 h · Home start of history · End live
            </p>

            <Slider
                label={`Time cursor, last ${String(SPAN_SECONDS / 86_400)} days`}
                tone={isLive ? "live" : "past"}
                size={size}
                {...(isNil(inputRef) ? {} : { inputRef })}
                min={0}
                max={SPAN_SECONDS}
                step={CURSOR_LIMITS.SHORT_STEP_MS / 1000}
                value={seconds}
                getValueText={() => valueText}
                onValueChange={handleValueChange}
                onValueCommitted={handleValueCommitted}
                onKey={handleKey}
            >
                {track.ticks.map((tick) => (
                    <span
                        key={tick.atMs}
                        className="absolute -top-1 h-3 w-px bg-tick"
                        style={{ left: toPercent(tick.fraction) }}
                    />
                ))}

                {track.hatched.map((stretch) => (
                    <span
                        key={stretch.from}
                        data-unknown=""
                        className="absolute -top-0.75 h-2.5 min-w-1.5 rounded-mark bg-gap-mark-hatch"
                        style={{ left: toPercent(stretch.from), width: toPercent(stretch.to - stretch.from) }}
                    />
                ))}

                <span
                    className={`absolute -top-0.5 -right-1 size-2 rounded-sharp ${isLive ? "bg-ink" : "bg-edge-past"}`}
                />
            </Slider>

            <TrackLabels track={track} />
        </div>
    );
};
