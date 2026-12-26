import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import preview from "#.storybook/preview";

import { ChevronIcon } from "../icons/chevron-icon";
import { EyeIcon } from "../icons/eye-icon";
import { EyeOffIcon } from "../icons/eye-off-icon";
import { MapIcon } from "../icons/map-icon";
import { MapOffIcon } from "../icons/map-off-icon";
import { NoDataIcon } from "../icons/no-data-icon";
import { PastIcon } from "../icons/past-icon";
import { SkipToEndIcon } from "../icons/skip-to-end-icon";
import { WarningIcon } from "../icons/warning-icon";
import { Button, type ButtonProps } from "./button";

/** Keeps the count itself, so a story asserts what the screen shows and needs no spy (EP-01). */
const PressCounter = (props: ButtonProps) => {
    const [presses, setPresses] = useState(0);
    const handleClick = () => {
        setPresses((count) => count + 1);
    };

    return (
        <>
            <Button {...props} onClick={handleClick} />

            <p className="text-ink">Pressed {presses} times</p>
        </>
    );
};

const meta = preview.meta({
    component: Button,
    render: (args) => <PressCounter {...args} />,
});

export const Outline = meta.story({
    args: { children: "Last data" },
    play: async ({ canvas }) => {
        canvas.getByRole("button", { name: "Last data" }).focus();

        await userEvent.keyboard("{Enter}");

        await expect(canvas.getByText("Pressed 1 times")).toBeVisible();
    },
});

export const Glass = meta.story({
    args: { variant: "glass", children: "Hide interface", size: "touch" },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Hide interface" });

        // The mock's size, whatever the page around it sets.
        await expect(getComputedStyle(button).fontSize).toBe("13px");
    },
});

export const Warm = meta.story({
    args: { variant: "warm", children: "Back to live" },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Back to live" });

        await expect(getComputedStyle(button).backgroundColor).toBe("rgb(233, 223, 200)");
    },
});

export const Cell = meta.story({ args: { variant: "cell", children: "-10 s" } });

export const Square = meta.story({
    args: { square: true, size: "touch", "aria-label": "Show interface", children: <EyeIcon /> },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Show interface" });
        const box = button.getBoundingClientRect();

        await expect([box.width, box.height]).toEqual([44, 44]);
        await expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    },
});

const ICONS = [
    ["Tactical map", MapIcon],
    ["Show interface", EyeIcon],
    ["Hide interface", EyeOffIcon],
    ["Back to live", SkipToEndIcon],
    ["No data", NoDataIcon],
    ["Map unavailable", MapOffIcon],
    ["The past", PastIcon],
    ["Old data", WarningIcon],
    ["Open the list", ChevronIcon],
] as const;

/** Every icon in a button, which its label names and the drawing does not. */
export const Icons = meta.story({
    render: () => (
        <div className="flex flex-wrap gap-2">
            {ICONS.map(([name, Drawing]) => (
                <Button key={name} square={true} size="touch" aria-label={name}>
                    <Drawing />
                </Button>
            ))}
        </div>
    ),
    play: async ({ canvas }) => {
        await expect(canvas.getAllByRole("button")).toHaveLength(9);
        await expect(canvas.queryByRole("img")).toBeNull();
    },
});

export const Disabled = meta.story({
    args: { children: "Go", disabled: true },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Go" });
        await expect(button).toBeDisabled();
        button.focus();

        await userEvent.keyboard("{Enter}");

        await expect(canvas.getByText("Pressed 0 times")).toBeVisible();
    },
});
