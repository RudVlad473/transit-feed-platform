import { useId } from "react";

import { TRAIL_SLIDER } from "./trail-slider";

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
        <div className="absolute top-2 right-2 z-1 flex items-center gap-3 rounded-page bg-page-panel/80 px-3 py-2 text-page-control text-page-panel-ink ring-1 ring-page-panel-ink/15 backdrop-blur-sm">
            <label htmlFor={id}>Trail</label>

            <input
                id={id}
                type="range"
                min={TRAIL_SLIDER.MIN_SECONDS}
                max={maxSeconds}
                step={TRAIL_SLIDER.STEP_SECONDS}
                value={seconds}
                className="w-32 accent-page-panel-ink"
                onChange={(event) => {
                    onChange(Number(event.target.value));
                }}
            />

            <output htmlFor={id} className="w-12 text-right font-page-mono">
                {seconds.toString()} s
            </output>
        </div>
    );
};
