import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { Attribution } from "./attribution";

const meta = preview.meta({
    component: Attribution,
});

const LINKS = [
    ["© HSL 2026", "https://www.hsl.fi/en/opendata"],
    ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
    ["OpenFreeMap", "https://openfreemap.org"],
    ["© OpenMapTiles", "https://www.openmaptiles.org/"],
    ["OpenStreetMap", "https://www.openstreetmap.org/copyright"],
] as const;

export const BothNotices = meta.story({
    play: async ({ canvas }) => {
        const attribution = canvas.getByRole("paragraph");

        await expect(attribution).toHaveTextContent(
            /^Vehicle data © HSL 2026, CC BY 4\.0 · OpenFreeMap © OpenMapTiles Data from OpenStreetMap$/,
        );

        for (const [name, address] of LINKS) {
            const link = canvas.getByRole("link", { name });

            await expect(link).toHaveAttribute("href", address);
            // Marked by more than its colour.
            await expect(getComputedStyle(link).textDecorationLine).toBe("underline");
        }

        const vehicleData = canvas.getByRole("link", { name: "© HSL 2026" });
        const mapData = canvas.getByRole("link", { name: "OpenFreeMap" });

        // The phone has a line for each notice, the desktop one line for both.
        if (window.innerWidth >= 1152) {
            await expect(mapData.getBoundingClientRect().top).toBe(vehicleData.getBoundingClientRect().top);
        } else {
            await expect(mapData.getBoundingClientRect().top).toBeGreaterThan(vehicleData.getBoundingClientRect().top);
        }

        await expect(attribution.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
        await expect(attribution.scrollWidth).toBeLessThanOrEqual(attribution.clientWidth);
    },
});

export const KeyboardFocus = meta.story({
    play: async ({ canvas }) => {
        await pressKeys("{Tab}");

        const link = canvas.getByRole("link", { name: "© HSL 2026" });

        await expect(link).toHaveFocus();
        await expect(getComputedStyle(link).outlineStyle).toBe("solid");
        await expect(getComputedStyle(link).outlineColor).toBe("rgb(255, 255, 255)");
    },
});
