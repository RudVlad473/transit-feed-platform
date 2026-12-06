import { useId } from "react";

const MIN_TRAIL_SECONDS = 10;
const STEP_SECONDS = 10;

/** The trail-length slider; `maxSeconds` is the longest trail the store keeps. */
export const TrailControl = ({
    seconds,
    maxSeconds,
    onChange,
}: {
    readonly seconds: number;
    readonly maxSeconds: number;
    readonly onChange: (seconds: number) => void;
}) => {
    const id = useId();
    return (
        <div className="absolute top-2 right-2 z-1 flex items-center gap-3 rounded bg-panel/80 px-3 py-2 text-sm text-panel-ink ring-1 ring-panel-ink/15 backdrop-blur-sm">
            <label htmlFor={id}>Trail</label>

            <input
                id={id}
                type="range"
                min={MIN_TRAIL_SECONDS}
                max={maxSeconds}
                step={STEP_SECONDS}
                value={seconds}
                className="w-32 accent-panel-ink"
                onChange={(event) => {
                    onChange(Number(event.target.value));
                }}
            />

            <output htmlFor={id} className="w-12 text-right font-mono">
                {seconds.toString()} s
            </output>
        </div>
    );
};
