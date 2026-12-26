import { isNil } from "es-toolkit";
import { type KeyboardEvent, useState } from "react";
import { expect, userEvent } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { Slider, type SliderProps } from "./slider";

type SliderDemoProps = Omit<SliderProps, "value" | "onValueChange" | "onValueCommitted" | "onKey"> & {
    readonly initialValue: number;
    /** How far the demo's own key handler moves for Page Up; without it, it takes no key. */
    readonly pageUpStep?: number;
    readonly width?: "full" | "trail";
};

/** Keeps the value as an owner does and writes both values out, so a story reads them from the screen (EP-01). */
const SliderDemo = ({ initialValue, pageUpStep, width = "full", ...props }: SliderDemoProps) => {
    const [shown, setShown] = useState(initialValue);
    const [asked, setAsked] = useState(initialValue);
    const handleValueChange = (value: number) => {
        setShown(value);
    };
    const handleValueCommitted = (value: number) => {
        setAsked(value);
    };
    const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== "PageUp" || isNil(pageUpStep)) {
            return false;
        }
        setShown(shown + pageUpStep);
        setAsked(shown + pageUpStep);
        return true;
    };

    return (
        <div className="px-2 py-3">
            <div className={width === "trail" ? "w-35" : "w-full"}>
                <Slider
                    {...props}
                    value={shown}
                    onValueChange={handleValueChange}
                    onValueCommitted={handleValueCommitted}
                    onKey={handleKey}
                />
            </div>

            <p>{`Shown ${String(shown)}, asked for ${String(asked)}`}</p>
        </div>
    );
};

const requireElement = (element: Element | null): HTMLElement => {
    if (!(element instanceof HTMLElement)) {
        throw new TypeError("a part of the slider is missing");
    }
    return element;
};

/** The elements of a slider found from its input, the one part that has a role. */
const findParts = (input: HTMLElement) => {
    const thumb = requireElement(input.parentElement);
    const track = requireElement(thumb.parentElement);

    return {
        thumb,
        track,
        fill: requireElement(track.firstElementChild),
        control: requireElement(track.parentElement),
    };
};

/** The focus ring is 4px wider than the thumb on every side: nothing may cut it off. */
const expectWholeRing = async (thumb: HTMLElement) => {
    const style = getComputedStyle(thumb);
    await expect(`${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`).toBe(
        "solid 2px rgb(255, 255, 255)",
    );
    for (let ancestor = thumb.parentElement; !isNil(ancestor); ancestor = ancestor.parentElement) {
        await expect(getComputedStyle(ancestor).overflow).toBe("visible");
    }
    const box = thumb.getBoundingClientRect();
    await expect(box.left - 4).toBeGreaterThanOrEqual(0);
    await expect(box.right + 4).toBeLessThanOrEqual(window.innerWidth);
};

const at = (fraction: number) => ({ left: `${String(fraction * 100)}%` });

const DAY_TICKS = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92];

const meta = preview.meta({
    component: SliderDemo,
});

export const Live = meta.story({
    args: {
        label: "Time cursor, last 7 days",
        initialValue: 1000,
        min: 0,
        max: 1000,
        getValueText: (value: number) => `Live, ${String(value)}`,
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const { thumb, fill, control } = findParts(input);

        await expect(input).toHaveAttribute("aria-valuetext", "Live, 1000");
        await expect(getComputedStyle(fill).backgroundColor).toBe("rgba(232, 234, 240, 0.75)");
        await expect(getComputedStyle(thumb).backgroundColor).toBe("rgb(244, 245, 248)");
        await expect(control.getBoundingClientRect().height).toBe(24);
    },
});

export const Past = meta.story({
    args: {
        label: "Time cursor, last 7 days",
        initialValue: 600,
        min: 0,
        max: 1000,
        step: 10,
        tone: "past",
        pageUpStep: 30,
        getValueText: (value: number) => `Moment ${String(value)}`,
        children: (
            <>
                {DAY_TICKS.map((fraction) => (
                    <span key={fraction} className="absolute -top-1 h-3 w-px bg-tick" style={at(fraction)} />
                ))}

                <span className="absolute -top-0.75 h-2.5 w-1.5 rounded-mark bg-gap-mark-hatch" style={at(0.3)} />

                <span className="absolute -top-0.75 h-2.5 w-6 rounded-mark bg-gap-mark-hatch" style={at(0.7)} />
            </>
        ),
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const { thumb, fill } = findParts(input);
        await expect(getComputedStyle(fill).backgroundColor).toBe("rgb(233, 223, 200)");
        await expect(getComputedStyle(thumb).backgroundColor).toBe("rgb(233, 223, 200)");

        await pressKeys("{Tab}{PageUp}");
        // The owner's 30, not Base UI's large step of 10, and not the two one after the other.
        await expect(canvas.getByText("Shown 630, asked for 630")).toBeVisible();

        await pressKeys("{ArrowLeft}");
        await expect(input).toHaveAttribute("aria-valuetext", "Moment 620");
    },
});

export const Trail = meta.story({
    args: {
        label: "Trail",
        initialValue: 100,
        min: 10,
        max: 180,
        step: 10,
        thumb: "square",
        width: "trail",
        getValueText: (value: number) => `${String(value)} seconds`,
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Trail" });
        const { control } = findParts(input);
        await expect(input).toHaveAttribute("aria-valuetext", "100 seconds");

        await pressKeys("{Tab}{ArrowRight}");
        await expect(input).toHaveAttribute("aria-valuetext", "110 seconds");
        await expect(canvas.getByText("Shown 110, asked for 110")).toBeVisible();

        const box = control.getBoundingClientRect();
        const clientY = box.top + box.height / 2;
        const user = userEvent.setup();
        await user.pointer({ keys: "[MouseLeft>]", target: control, coords: { clientX: box.left, clientY } });
        await user.pointer({ target: control, coords: { clientX: box.right, clientY } });
        // While the pointer is down the value moves and nothing is asked for.
        await expect(canvas.getByText("Shown 180, asked for 110")).toBeVisible();

        await user.pointer({ keys: "[/MouseLeft]", target: control, coords: { clientX: box.right, clientY } });
        await expect(canvas.getByText("Shown 180, asked for 180")).toBeVisible();
    },
});

export const Focused = meta.story({
    args: {
        label: "Time cursor, last 7 days",
        initialValue: 0,
        min: 0,
        max: 1000,
        size: "touch",
        getValueText: (value: number) => `Moment ${String(value)}`,
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const { thumb, control } = findParts(input);
        await expect(control.getBoundingClientRect().height).toBe(44);

        await pressKeys("{Tab}");
        await expect(input).toHaveFocus();
        await expectWholeRing(thumb);

        // End is not the demo's key, so it goes to Base UI.
        await pressKeys("{End}");
        await expect(canvas.getByText("Shown 1000, asked for 1000")).toBeVisible();
        await expectWholeRing(thumb);
    },
});
