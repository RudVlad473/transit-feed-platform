import { useState } from "react";
import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { TrailControl } from "./trail-control";

const TrailDemo = ({ initialSeconds }: { readonly initialSeconds: number }) => {
    const [seconds, setSeconds] = useState(initialSeconds);
    const handleChange = (next: number) => {
        setSeconds(next);
    };

    return <TrailControl seconds={seconds} maxSeconds={180} onChange={handleChange} />;
};

const meta = preview.meta({
    component: TrailDemo,
    args: { initialSeconds: 60 },
});

export const Sixty = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Trail" });

        await expect(input).toHaveAttribute("aria-valuetext", "60 seconds");
        await expect(input).toHaveAttribute("min", "10");
        await expect(input).toHaveAttribute("max", "180");
        await expect(canvas.getByText("60 s")).toBeVisible();

        await pressKeys("{Tab}{ArrowRight}");
        await expect(input).toHaveAttribute("aria-valuetext", "70 seconds");
        await expect(canvas.getByText("70 s")).toBeVisible();

        await pressKeys("{End}");
        await expect(canvas.getByText("180 s")).toBeVisible();
        await pressKeys("{Home}");
        await expect(canvas.getByText("10 s")).toBeVisible();
    },
});
