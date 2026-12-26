import { isNil } from "es-toolkit";
import { expect, fn, userEvent, within } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { type LegendMode } from "../map/legend-mode";
import { VehicleLegend } from "./vehicle-legend";

const NONE_HIDDEN: ReadonlySet<LegendMode> = new Set();
const TRAM_HIDDEN: ReadonlySet<LegendMode> = new Set<LegendMode>(["tram"]);

const meta = preview.meta({
    component: VehicleLegend,
    args: { hiddenModes: NONE_HIDDEN, onModeToggle: fn() },
});

const NAMES = ["Bus", "Tram", "Train", "Metro", "Ferry", "Other"];

const readSwatchOpacity = (toggle: HTMLElement) => {
    const swatch = toggle.querySelector("span");

    if (isNil(swatch)) {
        throw new Error("no swatch in the entry");
    }

    return Number(getComputedStyle(swatch).opacity);
};

export const Default = meta.story({
    play: async ({ canvas }) => {
        const list = within(canvas.getByRole("list", { name: "Modes" }));

        await expect(list.getAllByRole("listitem").map((entry) => entry.textContent)).toEqual(NAMES);
        const toggles = list.getAllByRole("button");
        await expect(toggles.map((toggle) => toggle.textContent)).toEqual(NAMES);
        await expect(toggles.map((toggle) => toggle.getAttribute("aria-pressed"))).toEqual(NAMES.map(() => "true"));
        // Not a mode: it stands apart from the list.
        const halted = canvas.getByText("Halted at a stop");
        await expect(halted).toBeVisible();
        await expect(halted.closest("ul")).toBeNull();
    },
});

export const TramHidden = meta.story({
    args: { hiddenModes: TRAM_HIDDEN },
    play: async ({ canvas }) => {
        const tram = canvas.getByRole("button", { name: "Tram" });
        const bus = canvas.getByRole("button", { name: "Bus" });

        await expect(tram).toHaveAttribute("aria-pressed", "false");
        await expect(bus).toHaveAttribute("aria-pressed", "true");
        // Dimmed, and struck through: a mark that colour is not the only carrier of.
        await expect(getComputedStyle(tram).textDecorationLine).toBe("line-through");
        await expect(getComputedStyle(bus).textDecorationLine).toBe("none");
        await expect(readSwatchOpacity(tram)).toBeLessThan(1);
        await expect(readSwatchOpacity(bus)).toBe(1);
    },
});

export const Toggling = meta.story({
    play: async ({ args, canvas }) => {
        await userEvent.click(canvas.getByRole("button", { name: "Ferry" }));
        await expect(args.onModeToggle).toHaveBeenLastCalledWith("ferry");

        canvas.getByRole("button", { name: "Bus" }).focus();
        await pressKeys(" ");
        await expect(args.onModeToggle).toHaveBeenLastCalledWith("bus");
        await expect(args.onModeToggle).toHaveBeenCalledTimes(2);
    },
});
