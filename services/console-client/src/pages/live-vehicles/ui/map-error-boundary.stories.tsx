import type { ReactNode } from "react";
import { expect } from "storybook/test";

import preview from "#.storybook/preview";

import { MapErrorBoundary } from "./map-error-boundary";

/** A map that stops while it renders, as one does on a basemap error nobody expected. */
const StoppingMap = (): ReactNode => {
    throw new RangeError("a basemap error nobody expected");
};

const meta = preview.meta({
    component: MapErrorBoundary,
});

export const MapStops = meta.story({
    render: () => (
        <>
            <MapErrorBoundary>
                <StoppingMap />
            </MapErrorBoundary>

            <p>Outside the map</p>
        </>
    ),
    play: async ({ canvas }) => {
        const panel = canvas.getByRole("alert");

        await expect(canvas.getByRole("heading", { level: 2, name: "Map unavailable" })).toBeVisible();
        await expect(panel).toHaveTextContent("The map stopped on an unexpected error.");
        await expect(canvas.getByRole("button", { name: "Reload the page" })).toBeVisible();
        await expect(canvas.getByText("Outside the map")).toBeVisible();
    },
});

export const MapRuns = meta.story({
    render: () => (
        <MapErrorBoundary>
            <p>The map</p>
        </MapErrorBoundary>
    ),
    play: async ({ canvas }) => {
        await expect(canvas.getByText("The map")).toBeVisible();
        await expect(canvas.queryByRole("alert")).toBeNull();
    },
});
