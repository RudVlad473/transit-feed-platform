import { Slider as BaseSlider } from "@base-ui/react/slider";
import type { KeyboardEvent, ReactNode } from "react";

export type SliderProps = Omit<BaseSlider.Root.Props<number>, "children" | "className" | "thumbAlignment"> & {
    /** The slider's accessible name. */
    readonly label: string;
    /** The value in words, for a screen reader. */
    readonly getValueText: (value: number) => string;
    readonly tone?: "live" | "past";
    readonly thumb?: "line" | "square";
    readonly size?: "regular" | "touch";
    /** The owner's own keys: true for a key it has taken, which the slider then leaves alone. */
    readonly onKey?: (event: KeyboardEvent<HTMLInputElement>) => boolean;
    /** Marks on the track, under the thumb, which the owner places by their fraction of its width. */
    readonly children?: ReactNode;
    readonly className?: string;
};

export const Slider = ({ label, value, min, max }: SliderProps) => (
    <input type="range" aria-label={label} min={min} max={max} value={value} readOnly={true} />
);
