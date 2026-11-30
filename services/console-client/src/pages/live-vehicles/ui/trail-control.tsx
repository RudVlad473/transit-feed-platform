import { useId } from "react";

/** The shortest trail the slider offers, in seconds. */
const MIN_SECONDS = 10;
const STEP_SECONDS = 10;

/** The trail's length as a slider over `MIN_SECONDS` to `maxSeconds`, the longest the store keeps. */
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
        <div className="absolute top-2 right-2 z-1 flex items-center gap-3 rounded bg-surface/80 px-3 py-2 text-sm text-ink">
            <label htmlFor={id}>Trail</label>

            <input
                id={id}
                type="range"
                min={MIN_SECONDS}
                max={maxSeconds}
                step={STEP_SECONDS}
                value={seconds}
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
