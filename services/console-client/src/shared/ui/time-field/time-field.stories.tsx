import { useState } from "react";
import { expect, fireEvent, userEvent } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { TimeField, type TimeFieldProps } from "./time-field";

type TimeFieldDemoProps = Omit<TimeFieldProps, "value" | "onValueChange" | "onSubmit">;

/** Keeps the time as an owner does and writes it out, with what Enter submitted (EP-01). */
const TimeFieldDemo = (props: TimeFieldDemoProps) => {
    const [time, setTime] = useState("08:15:00");
    const [submitted, setSubmitted] = useState("nothing");
    const handleValueChange = (value: string) => {
        setTime(value);
    };
    const handleSubmit = () => {
        setSubmitted(time);
    };

    return (
        <div className="flex flex-col items-start gap-3">
            <TimeField
                {...props}
                value={time}
                onValueChange={handleValueChange}
                onSubmit={handleSubmit}
                // The mock's width, which is too narrow for a browser that writes AM and PM.
                className="w-28"
            />

            <p>{`Time ${time === "" ? "none" : time}, submitted ${submitted}`}</p>
        </div>
    );
};

const meta = preview.meta({
    component: TimeFieldDemo,
    args: { label: "Time, Helsinki" },
});

export const Filled = meta.story({
    play: async ({ canvas }) => {
        const field = canvas.getByLabelText("Time, Helsinki");

        await expect(field).toHaveValue("08:15:00");
        await expect(field.getBoundingClientRect().height).toBe(34);
        // Narrower, and the field cuts off its AM or PM.
        await expect(field.getBoundingClientRect().width).toBe(144);
    },
});

export const Focused = meta.story({
    play: async ({ canvas }) => {
        const field = canvas.getByLabelText("Time, Helsinki");

        // The first Tab stops at the hours; the digits run on through the minutes and seconds.
        await pressKeys("{Tab}");
        await pressKeys("081600", async () => {
            await fireEvent.change(field, { target: { value: "08:16:00" } });
        });
        await pressKeys("{Enter}");

        await expect(canvas.getByText("Time 08:16:00, submitted 08:16:00")).toBeVisible();
        await expect(getComputedStyle(field).outlineStyle).toBe("solid");
        await expect(getComputedStyle(field).outlineWidth).toBe("2px");
    },
});

export const Empty = meta.story({
    args: { size: "touch" },
    play: async ({ canvas }) => {
        const field = canvas.getByLabelText("Time, Helsinki");
        await expect(field.getBoundingClientRect().height).toBe(44);

        await pressKeys("{Tab}");
        // One part gone: the field holds no time any more, and says so instead of the last one.
        await pressKeys("{Delete}", () => userEvent.clear(field));

        await expect(canvas.getByText("Time none, submitted nothing")).toBeVisible();
    },
});
