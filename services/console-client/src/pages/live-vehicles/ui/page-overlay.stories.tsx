import { expect } from "storybook/test";

import preview from "#.storybook/preview";

import { PageOverlay } from "./page-overlay";

const meta = preview.meta({
    component: PageOverlay,
});

/** The box of the place that holds the text, as the overlay lays it out. */
const measure = (element: HTMLElement) => element.getBoundingClientRect();

/** Every place filled, over a full-window stand-in for the map. */
export const AllPlaces = meta.story({
    args: {
        status: <p>The status</p>,
        notice: <p>The notice</p>,
        controls: <button type="button">Hide interface</button>,
        time: <button type="button">Back 10 seconds</button>,
        attribution: <p>The attribution</p>,
    },
    render: (args) => (
        <div>
            <button type="button" aria-label="The map" className="fixed inset-0" />

            <PageOverlay {...args} />
        </div>
    ),
    play: async ({ canvas }) => {
        // CH-30: the desktop's arrangement from 72rem, the phone's below it.
        const isWide = window.innerWidth >= 1152;
        const map = canvas.getByRole("button", { name: "The map" });
        const status = measure(canvas.getByText("The status"));
        const notice = measure(canvas.getByText("The notice"));
        const controls = measure(canvas.getByRole("button", { name: "Hide interface" }));
        const attribution = measure(canvas.getByText("The attribution"));

        await expect([status.left, status.top]).toEqual(isWide ? [24, 20] : [16, 12]);
        await expect(notice.top).toBe(isWide ? 20 : 136);
        await expect([window.innerWidth - controls.right, controls.top]).toEqual(isWide ? [16, 16] : [16, 12]);
        await expect([window.innerWidth - attribution.right, window.innerHeight - attribution.bottom]).toEqual([0, 0]);

        // What the page returns at a point is what a pointer there reaches.
        const back = canvas.getByRole("button", { name: "Back 10 seconds" });
        const backBox = measure(back);
        await expect(document.elementFromPoint(backBox.left + 2, backBox.top + 2)).toBe(back);
        // Over the status' text, above the time controls inside their scrim, and in the middle: the map.
        await expect(document.elementFromPoint(status.left + 2, status.top + 2)).toBe(map);
        await expect(document.elementFromPoint(backBox.left + 2, backBox.top - 30)).toBe(map);
        await expect(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)).toBe(map);

        await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    },
});
