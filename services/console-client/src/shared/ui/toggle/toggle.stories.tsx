import { isNil } from "es-toolkit";
import { useState } from "react";
import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { MapIcon } from "../icons/map-icon";
import { ChipSwatch } from "./chip-swatch";
import { SwitchGlyph } from "./switch-glyph";
import { Toggle, type ToggleProps } from "./toggle";

/** The map's own button: it keeps the state as an owner does and writes which view it gave (EP-01). */
const TacticalMapDemo = ({ defaultPressed = false, ...props }: ToggleProps) => {
    const [pressed, setPressed] = useState(defaultPressed);
    const handlePressedChange = (next: boolean) => {
        setPressed(next);
    };

    return (
        <Toggle {...props} pressed={pressed} onPressedChange={handlePressedChange}>
            <MapIcon />

            <span>Tactical map</span>

            <SwitchGlyph />

            <span className="w-4.5 text-left text-ink-muted tabular-nums">{pressed ? "2D" : "3D"}</span>
        </Toggle>
    );
};

const meta = preview.meta({
    component: Toggle,
});

/** The glyph's track and knob, which the button's state moves. */
const readGlyph = (button: HTMLElement) => {
    const knob = button.querySelector("span.relative > span");
    const track = knob?.parentElement;

    if (isNil(knob) || isNil(track)) {
        throw new Error("no switch in the button");
    }

    return {
        track: getComputedStyle(track).backgroundColor,
        knob: knob.getBoundingClientRect().left - track.getBoundingClientRect().left,
    };
};

export const Off = meta.story({
    render: () => <TacticalMapDemo />,
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: /^Tactical map/u });

        await expect(button).toHaveAttribute("aria-pressed", "false");
        await expect(button).toHaveTextContent("3D");
        await expect(button.getBoundingClientRect().height).toBe(36);
        // The mock's size, whatever the page around it sets.
        await expect(getComputedStyle(button).fontSize).toBe("13px");
        await expect(readGlyph(button)).toEqual({ track: "rgba(255, 255, 255, 0.2)", knob: 2 });
    },
});

export const On = meta.story({
    render: () => <TacticalMapDemo />,
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: /^Tactical map/u });

        await pressKeys("{Tab} ");
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await pressKeys("{Enter}");
        await expect(button).toHaveAttribute("aria-pressed", "false");
        await pressKeys("{Enter}");

        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(button).toHaveTextContent("2D");
        await expect(getComputedStyle(button).outlineStyle).toBe("solid");
        await expect(getComputedStyle(button).outlineWidth).toBe("2px");
        // The glyph slides to its new place.
        for (const animation of button.getAnimations({ subtree: true })) {
            animation.finish();
        }
        await expect(readGlyph(button)).toEqual({ track: "rgb(232, 234, 240)", knob: 14 });
    },
});

export const IconOnly = meta.story({
    args: {
        look: "filled",
        size: "touch",
        square: true,
        defaultPressed: true,
        "aria-label": "Tactical map",
        children: <MapIcon className="size-4.5" />,
    },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Tactical map" });
        const box = button.getBoundingClientRect();

        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect([box.width, box.height]).toEqual([44, 44]);
        await expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
        await expect(getComputedStyle(button).backgroundColor).toBe("rgb(232, 234, 240)");
        await expect(getComputedStyle(button).color).toBe("rgb(17, 19, 24)");
    },
});

export const Chip = meta.story({
    args: {
        look: "chip",
        defaultPressed: true,
        children: [<ChipSwatch key="swatch" className="bg-mode-bus" />, "Bus"],
    },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Bus" });
        const swatch = button.querySelector("span");

        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(getComputedStyle(button).fontSize).toBe("12px");
        await expect(getComputedStyle(button).textDecorationLine).toBe("none");
        await expect(swatch?.getBoundingClientRect().width).toBe(14);
        await expect(swatch?.getBoundingClientRect().height).toBe(4);
        // On a whole pixel, where it is painted at the row's middle and not below it.
        await expect(Number(swatch?.getBoundingClientRect().top) - button.getBoundingClientRect().top).toBe(10);

        await pressKeys("{Tab} ");

        await expect(button).toHaveAttribute("aria-pressed", "false");
        await expect(getComputedStyle(button).textDecorationLine).toBe("line-through");
    },
});
