import { Slider } from "@/shared/ui";

import { TRAIL_SLIDER } from "./trail-slider";
import { useIsWide } from "./use-is-wide";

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
    const size = useIsWide() ? "regular" : "touch";

    return (
        <div className="flex items-center gap-2.5 wide:gap-3">
            {/* The slider carries the name. */}
            <span aria-hidden="true" className="text-ink-muted">
                Trail
            </span>

            <div className="w-26 wide:w-35">
                <Slider
                    label="Trail"
                    thumb="square"
                    size={size}
                    min={TRAIL_SLIDER.MIN_SECONDS}
                    max={maxSeconds}
                    step={TRAIL_SLIDER.STEP_SECONDS}
                    value={seconds}
                    getValueText={(value) => `${String(value)} seconds`}
                    onValueChange={(value) => {
                        onChange(value);
                    }}
                />
            </div>

            <span className="w-10 text-right tabular-nums">{`${String(seconds)} s`}</span>
        </div>
    );
};
