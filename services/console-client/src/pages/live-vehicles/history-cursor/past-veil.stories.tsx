import { isNil } from "es-toolkit";
import { expect, waitFor } from "storybook/test";

import { emulateReducedMotion } from "#.storybook/motion";
import preview from "#.storybook/preview";

import { CursorAnnouncement } from "./cursor-announcement";
import { answerWithPicture, moveCursorTo, resetCursor } from "./cursor-story-setup";
import { PastVeil } from "./past-veil";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");
const MOMENT = "2026-12-11T08:15:00+02:00";

/** The veil over a stand-in for the map, which is a button so that a pointer's way to it can be told. */
const PastVeilDemo = () => (
    <div className="relative h-96">
        <button type="button" aria-label="The map" className="absolute inset-0" />

        <PastVeil />

        <CursorAnnouncement />
    </div>
);

const meta = preview.meta({
    component: PastVeilDemo,
    beforeEach: resetCursor,
});

const find = (canvasElement: HTMLElement, layer: "tint" | "loading"): HTMLElement => {
    const element = canvasElement.querySelector<HTMLElement>(`[data-veil="${layer}"]`);
    if (isNil(element)) {
        throw new Error(`the veil has no ${layer} layer`);
    }
    return element;
};

/** The names of the animations running anywhere in the veil. */
const readAnimations = (canvasElement: HTMLElement) =>
    [find(canvasElement, "tint"), find(canvasElement, "loading")].flatMap((layer) =>
        layer.getAnimations({ subtree: true }).map((animation) => (animation as CSSAnimation).animationName),
    );

const readOpacities = (canvasElement: HTMLElement) =>
    [find(canvasElement, "tint"), find(canvasElement, "loading")].map((layer) => getComputedStyle(layer).opacity);

/** What a pointer in the middle of the stand-in reaches. */
const readPointed = (map: HTMLElement) => {
    const box = map.getBoundingClientRect();
    return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
};

export const Live = meta.story({
    play: async ({ canvas, canvasElement }) => {
        await expect(readOpacities(canvasElement)).toEqual(["0", "0"]);
        await expect(readAnimations(canvasElement)).toEqual([]);
        await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    },
});

export const Past = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
        answerWithPicture(MOMENT);
    },
    play: async ({ canvas, canvasElement }) => {
        const map = canvas.getByRole("button", { name: "The map" });

        await expect(readOpacities(canvasElement)).toEqual(["1", "0"]);
        // The past's warm vignette.
        await expect(getComputedStyle(find(canvasElement, "tint")).backgroundImage).toContain("233, 208, 160");
        await expect(readAnimations(canvasElement)).toEqual([]);
        await expect(readPointed(map)).toBe(map);
        await expect(canvas.getByRole("status").textContent).toBe("Showing Fri 11 Dec, 08:15:00");
    },
});

/** The dim breathes under a passing sheen, and a pointer still reaches the map. */
export const Loading = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
    },
    play: async ({ canvas, canvasElement }) => {
        const map = canvas.getByRole("button", { name: "The map" });

        await waitFor(() => expect(readOpacities(canvasElement)).toEqual(["1", "1"]));
        await expect(readAnimations(canvasElement).sort()).toEqual(["breathe", "sheen"]);
        await expect(readPointed(map)).toBe(map);
        await expect(canvas.getByRole("status").textContent).toBe("Loading Fri 11 Dec, 08:15:00");
    },
});

export const ReducedMotion = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
    },
    play: async ({ canvasElement }) => {
        // The built Storybook has no driver to ask the browser with.
        if (!("__vitest_browser__" in globalThis)) {
            return;
        }
        // Taken back here and not by a cleanup: after the file's last story none runs, and the page keeps the asking.
        const restore = await emulateReducedMotion();
        try {
            // Else the assertion under it would say nothing.
            await expect(window.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(true);
            await waitFor(() => expect(readOpacities(canvasElement)).toEqual(["1", "1"]));
            await expect(readAnimations(canvasElement)).toEqual([]);
        } finally {
            await restore();
        }
    },
});
