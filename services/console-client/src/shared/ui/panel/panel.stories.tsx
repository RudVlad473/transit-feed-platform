import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { Button } from "../button/button";
import { MapOffIcon } from "../icons/map-off-icon";
import { NoDataIcon } from "../icons/no-data-icon";
import { Panel } from "./panel";

const meta = preview.meta({
    component: Panel,
});

/** Every part of the panel lies inside its box, and no line of it runs wider than its place. */
const expectAllInside = async (panel: HTMLElement) => {
    const outer = panel.getBoundingClientRect();

    await expect(outer.right).toBeLessThanOrEqual(window.innerWidth);

    for (const part of panel.querySelectorAll("*")) {
        const box = part.getBoundingClientRect();

        await expect(box.left).toBeGreaterThanOrEqual(outer.left);
        await expect(box.right).toBeLessThanOrEqual(outer.right);
        await expect(box.bottom).toBeLessThanOrEqual(outer.bottom);
    }

    await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
};

export const History = meta.story({
    args: {
        look: "history",
        role: "status",
        eyebrow: "No data recorded",
        icon: <NoDataIcon className="size-3.5" />,
        heading: "This moment falls in a gap in the recording",
        children: (
            <p>
                Nothing was stored from Wed 9 Dec, 02:10 to 04:40. The map is empty because of the gap, not because no
                vehicles were running.
            </p>
        ),
        actions: [
            <Button key="before">Last data, 02:09:59</Button>,
            <Button key="after">Data resumes, 04:40:00</Button>,
        ],
    },
    play: async ({ canvas }) => {
        const panel = canvas.getByRole("status");
        const heading = canvas.getByRole("heading", { level: 2, name: "This moment falls in a gap in the recording" });

        await expect(heading).toBeVisible();
        await expect(canvas.getByText("No data recorded")).toBeVisible();
        await expect(panel.getBoundingClientRect().width).toBeLessThanOrEqual(420);
        await expectAllInside(panel);

        await pressKeys("{Tab}");
        await expect(canvas.getByRole("button", { name: "Last data, 02:09:59" })).toHaveFocus();
        await pressKeys("{Tab}");
        await expect(canvas.getByRole("button", { name: "Data resumes, 04:40:00" })).toHaveFocus();
    },
});

export const Notice = meta.story({
    args: {
        look: "notice",
        role: "alert",
        icon: <MapOffIcon className="size-6" />,
        heading: "Map unavailable",
        children: (
            <p>
                The map needs WebGL 2, which this browser does not offer or has turned off. The status at the top left
                still reports the data.
            </p>
        ),
    },
    play: async ({ canvas }) => {
        const panel = canvas.getByRole("alert");

        await expect(canvas.getByRole("heading", { level: 2, name: "Map unavailable" })).toBeVisible();
        await expect(panel.getBoundingClientRect().width).toBeLessThanOrEqual(460);
        await expect(panel.querySelector("svg")?.getBoundingClientRect().width).toBe(24);
        await expect(getComputedStyle(panel).backgroundColor).toBe("rgb(21, 23, 29)");
        await expectAllInside(panel);
    },
});
