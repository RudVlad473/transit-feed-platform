import { useState } from "react";
import { expect, screen, waitFor } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { Select, type SelectProps } from "./select";

const DAYS = [
    { value: "2026-12-12", label: "Today" },
    { value: "2026-12-11", label: "Yesterday" },
    { value: "2026-12-10", label: "Thu 10 Dec" },
    { value: "2026-12-09", label: "Wed 9 Dec" },
];

type SelectDemoProps = Omit<SelectProps, "value" | "onValueChange" | "options"> & {
    /** At the window's right edge, where a list has the least room. */
    readonly atEnd?: boolean;
};

/** Keeps the chosen day as an owner does, so a story reads it from the button (EP-01). */
const SelectDemo = ({ atEnd = false, ...props }: SelectDemoProps) => {
    const [day, setDay] = useState("2026-12-12");
    const handleValueChange = (value: string) => {
        setDay(value);
    };

    return (
        <div className={atEnd ? "flex justify-end" : "flex"}>
            <Select {...props} options={DAYS} value={day} onValueChange={handleValueChange} className="w-30" />
        </div>
    );
};

const meta = preview.meta({
    component: SelectDemo,
    args: { label: "Day" },
});

/** The option of the open list, once the list has put the focus on it. */
const expectFocusedOption = async (name: string) => {
    await waitFor(() => expect(screen.getByRole("option", { name })).toHaveFocus());
};

const expectClosedOn = async (button: HTMLElement, day: string) => {
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
    await expect(button).toHaveTextContent(day);
};

export const Closed = meta.story({
    play: async ({ canvas }) => {
        const button = canvas.getByRole("combobox", { name: "Day" });

        await expect(button).toHaveTextContent("Today");
        await expect(button.getBoundingClientRect().height).toBe(34);
    },
});

export const Open = meta.story({
    args: { size: "touch", atEnd: true },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("combobox", { name: "Day" }).getBoundingClientRect().height).toBe(44);

        await pressKeys("{Tab}{Enter}");
        await expectFocusedOption("Today");

        const list = screen.getByRole("listbox").getBoundingClientRect();
        await expect(list.left).toBeGreaterThanOrEqual(0);
        await expect(list.right).toBeLessThanOrEqual(window.innerWidth);
        await expect(list.bottom).toBeLessThanOrEqual(window.innerHeight);
        await expect(screen.getAllByRole("option")).toHaveLength(4);
    },
});

export const Chosen = meta.story({
    play: async ({ canvas }) => {
        const button = canvas.getByRole("combobox", { name: "Day" });

        await pressKeys("{Tab}{Enter}");
        await expectFocusedOption("Today");
        await pressKeys("{ArrowDown}");
        await expectFocusedOption("Yesterday");
        await pressKeys("{Enter}");
        await expectClosedOn(button, "Yesterday");

        await pressKeys("{Enter}");
        await expectFocusedOption("Yesterday");
        await pressKeys("{ArrowDown}");
        await expectFocusedOption("Thu 10 Dec");
        await pressKeys("{Escape}");
        await expectClosedOn(button, "Yesterday");
    },
});
