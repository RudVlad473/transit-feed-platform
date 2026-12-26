import { expect, within } from "storybook/test";

import preview from "#.storybook/preview";

import { VehicleLegend } from "./vehicle-legend";

const meta = preview.meta({
    component: VehicleLegend,
});

export const Default = meta.story({
    play: async ({ canvas }) => {
        const modes = within(canvas.getByRole("list", { name: "Modes" })).getAllByRole("listitem");

        await expect(modes.map((mode) => mode.textContent)).toEqual([
            "Bus",
            "Tram",
            "Train",
            "Metro",
            "Ferry",
            "Other",
        ]);
        // Not a mode: it stands apart from the list.
        const halted = canvas.getByText("Halted at a stop");
        await expect(halted).toBeVisible();
        await expect(halted.closest("ul")).toBeNull();
    },
});
