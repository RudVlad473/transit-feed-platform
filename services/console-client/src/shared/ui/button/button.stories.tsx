import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import preview from "#.storybook/preview";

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

export const Glass = meta.story({ args: { variant: "glass", children: "Hide interface", size: "touch" } });

export const Warm = meta.story({
    args: { variant: "warm", children: "Back to live" },
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Back to live" });

        await expect(getComputedStyle(button).backgroundColor).toBe("rgb(233, 223, 200)");
    },
});

export const Cell = meta.story({ args: { variant: "cell", children: "-10 s" } });

export const Square = meta.story({
    args: { square: true, size: "touch", "aria-label": "Show interface", children: "+" },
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
