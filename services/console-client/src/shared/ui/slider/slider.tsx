import { Slider as BaseSlider } from "@base-ui/react/slider";
import type { BaseUIEvent } from "@base-ui/react/types";
import { isNil } from "es-toolkit";
import type { KeyboardEvent, ReactNode, Ref } from "react";

import { resolveClasses } from "../resolve-classes";
import { sliderControlClasses, sliderFillClasses, sliderThumbClasses } from "./slider-classes";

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
    /** The thumb's input, which holds the focus: for an owner that moves the focus to the slider. */
    readonly inputRef?: Ref<HTMLInputElement>;
    /** Marks on the track, under the thumb, which the owner places by their fraction of its width. */
    readonly children?: ReactNode;
    readonly className?: string;
};

export const Slider = ({
    label,
    getValueText,
    tone = "live",
    thumb = "line",
    size = "regular",
    onKey,
    inputRef,
    children,
    className,
    ...props
}: SliderProps) => {
    const handleKeyDown = (event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>) => {
        if (onKey?.(event) === true) {
            // The first stops the native range input's own step, the second Base UI's.
            event.preventDefault();
            event.preventBaseUIHandler();
        }
    };

    return (
        // The thumb's centre stands on the value's fraction of the width, as the marks do.
        <BaseSlider.Root {...props} thumbAlignment="center" className={resolveClasses("w-full", className)}>
            <BaseSlider.Control className={sliderControlClasses({ size })}>
                <BaseSlider.Track className="h-1 w-full rounded-mark bg-track">
                    <BaseSlider.Indicator className={sliderFillClasses({ tone })} />

                    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
                        {children}
                    </span>

                    <BaseSlider.Thumb
                        // Left out without an owner's ref, which the input's own type does not take as undefined.
                        {...(isNil(inputRef) ? {} : { inputRef })}
                        aria-label={label}
                        getAriaValueText={(_formatted, value) => getValueText(value)}
                        onKeyDown={handleKeyDown}
                        className={sliderThumbClasses({ tone, shape: thumb, size })}
                    />
                </BaseSlider.Track>
            </BaseSlider.Control>
        </BaseSlider.Root>
    );
};
