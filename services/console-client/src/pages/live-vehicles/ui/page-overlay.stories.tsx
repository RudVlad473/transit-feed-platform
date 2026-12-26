import { isNil } from "es-toolkit";
import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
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
        // The desktop's arrangement starts at the `wide:` breakpoint, the phone's below it.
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

/** How the place around an element stands: whether it can be reached at all, and how much of it is seen. */
const readPlace = (element: HTMLElement) => {
    const inert = element.closest<HTMLElement>("[inert]");

    return { isInert: !isNil(inert), opacity: getComputedStyle(inert ?? element).opacity };
};

const GONE = { isInert: true, opacity: "0" };
const THERE = { isInert: false, opacity: "1" };

/** The interface hidden over a stale Feed: the banner and the attribution stay. */
export const HiddenWithBanner = meta.story({
    args: {
        isHidden: true,
        status: <p>The status</p>,
        mark: <p>The past mark</p>,
        notice: <p role="alert">The banner</p>,
        controls: <button type="button">Show interface</button>,
        time: <button type="button">Back 10 seconds</button>,
        attribution: <a href="#attribution">The attribution</a>,
    },
    render: (args) => (
        <div>
            <button type="button" aria-label="The map" className="fixed inset-0" />

            <PageOverlay {...args} />
        </div>
    ),
    play: async ({ canvas }) => {
        const map = canvas.getByRole("button", { name: "The map" });
        const back = canvas.getByText("Back 10 seconds");

        await expect(readPlace(canvas.getByText("The status"))).toEqual(GONE);
        await expect(readPlace(canvas.getByText("The past mark"))).toEqual(GONE);
        await expect(readPlace(back)).toEqual(GONE);
        await expect(readPlace(canvas.getByRole("alert"))).toEqual(THERE);
        await expect(readPlace(canvas.getByRole("link", { name: "The attribution" }))).toEqual(THERE);
        // What is hidden does not stand between a pointer and the map.
        const backBox = measure(back);
        await expect(document.elementFromPoint(backBox.left + 2, backBox.top + 2)).toBe(map);

        map.focus();
        await pressKeys("{Tab}");
        await expect(canvas.getByRole("button", { name: "Show interface" })).toHaveFocus();
        await pressKeys("{Tab}");
        await expect(canvas.getByRole("link", { name: "The attribution" })).toHaveFocus();
    },
});

/** The interface hidden with a past moment's panel over the map: the panel is not the overlay's and works. */
export const HiddenWithPanel = meta.story({
    args: {
        isHidden: true,
        status: <p>The status</p>,
        controls: <button type="button">Show interface</button>,
        time: <button type="button">Back 10 seconds</button>,
        attribution: <p>The attribution</p>,
    },
    render: (args) => (
        <div>
            {/* Where the page's past panel stands: in the middle, under the overlay. */}
            <div className="fixed inset-0 flex items-center justify-center">
                <button type="button">Go to start of history</button>
            </div>

            <PageOverlay {...args} />
        </div>
    ),
    play: async ({ canvas }) => {
        const action = canvas.getByRole("button", { name: "Go to start of history" });
        const box = measure(action);

        await expect(document.elementFromPoint(box.left + 2, box.top + 2)).toBe(action);
        await expect(readPlace(action)).toEqual(THERE);
    },
});
