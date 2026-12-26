import { useRef } from "react";
import { expect, waitFor, within } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import { TrailControl } from "../ui/trail-control";
import { VehicleLegend } from "../ui/vehicle-legend";
import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";
import { TimeSection } from "./time-section";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const readPresentMs = () => PRESENT_MS;

/** The section with what stands beside the cursor on the page, as wide as the story or as given. */
const TimeSectionDemo = ({ width = "full" }: { readonly width?: "full" | "narrowest-desktop" }) => {
    const trackRef = useRef<HTMLInputElement>(null);

    return (
        <div className={width === "full" ? "w-full" : "w-276 max-w-full"}>
            <TimeSection
                readNowMs={readPresentMs}
                legend={<VehicleLegend hiddenModes={new Set()} onModeToggle={() => null} />}
                trail={<TrailControl seconds={60} maxSeconds={180} onChange={() => null} />}
                trackRef={trackRef}
            />
        </div>
    );
};

const moveTo = (moment: string) => {
    useCursorStore.getState().move({ kind: "to", atMs: Date.parse(moment) }, PRESENT_MS);
};

const meta = preview.meta({
    component: TimeSectionDemo,
    // The cursor and the history outlive a story, so each one starts from live with none read.
    beforeEach: () => {
        useCursorStore.getState().returnToLive();
        useRecordingHistoryStore.setState({ history: null });
    },
});

/** The desktop's row: the readout at the left, the steps in the middle, then Go to and Live, none over another. */
const expectOneRow = async (region: HTMLElement) => {
    const section = within(region);
    const whole = region.getBoundingClientRect();
    const parts = [
        section.getByText("Fri 11 Dec, 14:32:07"),
        section.getByRole("group", { name: "Step time" }),
        section.getByRole("group", { name: "Go to" }),
        section.getByRole("button", { name: "Live" }),
    ].map((part) => part.getBoundingClientRect());

    for (const [index, part] of parts.entries()) {
        await expect(part.left).toBeGreaterThanOrEqual(parts[index - 1]?.right ?? whole.left - 0.5);
    }
    await expect(parts.at(-1)?.right).toBeLessThanOrEqual(whole.right + 0.5);
    const [readout, steps] = parts;
    await expect(Math.abs((readout?.top ?? 0) + (readout?.height ?? 0) / 2 - (steps?.top ?? 0) - 18)).toBeLessThan(2);
    // The words before the fields stand on one line: a row too tight for them breaks them into two.
    await expect(section.getByText("Go to").getBoundingClientRect().height).toBeLessThan(24);
    return { whole, steps };
};

export const Live = meta.story({
    play: async ({ canvas }) => {
        const region = canvas.getByRole("region", { name: "Time" });

        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toBeVisible();
        await expect(canvas.getByRole("slider", { name: "Trail" })).toBeVisible();
        await expect(canvas.getByRole("list", { name: "Modes" })).toBeVisible();
        await expect(canvas.getByRole("button", { name: "Live" })).toBeDisabled();
        if (window.innerWidth >= 1152) {
            const { whole, steps } = await expectOneRow(region);
            // The steps stand in the middle of the window.
            const middle = (steps?.left ?? 0) + (steps?.width ?? 0) / 2;
            await expect(Math.abs(middle - whole.left - whole.width / 2)).toBeLessThan(8);
        } else {
            const readout = canvas.getByRole("button", { name: "Live, Fri 11 Dec, 14:32:07. Go to a time" });
            await expect(readout).toHaveAttribute("aria-expanded", "false");
            await expect(readout.getBoundingClientRect().height).toBe(44);
            await expect(canvas.getByRole("button", { name: "Live" }).getBoundingClientRect().height).toBe(44);
            await expect(canvas.queryByRole("group", { name: "Go to" })).not.toBeInTheDocument();
        }
    },
});

/** At the narrowest width of the desktop's arrangement, 1152 px less the page's margins. */
export const NarrowestDesktop = meta.story({
    args: { width: "narrowest-desktop" },
    play: async ({ canvas }) => {
        if (window.innerWidth >= 1152) {
            await expectOneRow(canvas.getByRole("region", { name: "Time" }));
        }
        // Not the scroll width: the track's thumb and end dot reach into the page's margin at the right end, as drawn.
        const region = canvas.getByRole("region", { name: "Time" });
        const whole = region.getBoundingClientRect();
        for (const part of within(region).getAllByRole("button")) {
            const box = part.getBoundingClientRect();
            await expect(box.left).toBeGreaterThanOrEqual(whole.left - 0.5);
            await expect(box.right).toBeLessThanOrEqual(whole.right + 0.5);
        }
    },
});

export const Past = meta.story({
    beforeEach: () => {
        moveTo("2026-12-11T08:15:00+02:00");
    },
    play: async ({ canvas }) => {
        const track = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        if (window.innerWidth < 1152) {
            await expect(
                canvas.getByRole("button", { name: "Showing Fri 11 Dec, 08:15:00. Go to a time" }),
            ).toBeVisible();
        }

        await clickPointer(canvas.getByRole("button", { name: "Back to live" }));

        await expect(canvas.getByRole("button", { name: "Live" })).toBeDisabled();
        // The pressed button is disabled now, and the focus stays in the time bar.
        await expect(track).toHaveFocus();
    },
});

export const StepToLive = meta.story({
    beforeEach: () => {
        moveTo("2026-12-11T14:32:00+02:00");
    },
    play: async ({ canvas }) => {
        await clickPointer(canvas.getByRole("button", { name: "Forward 10 seconds, +10 s" }));

        await expect(canvas.getByRole("button", { name: "Live" })).toBeDisabled();
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});

/** The phone's swap of the steps for Go to; the desktop shows both at once. */
export const GoTo = meta.story({
    // A moment of the morning, so that the time typed over its parts stays in the morning.
    beforeEach: () => {
        moveTo("2026-12-11T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        if (window.innerWidth >= 1152) {
            await expect(canvas.getByRole("group", { name: "Step time" })).toBeVisible();
            await expect(canvas.getByRole("group", { name: "Go to" })).toBeVisible();
            return;
        }
        const readout = () => canvas.getByRole("button", { name: /Go to a time$/ });

        await clickPointer(readout());
        await expect(readout()).toHaveAttribute("aria-expanded", "true");
        await expect(canvas.queryByRole("group", { name: "Step time" })).not.toBeInTheDocument();
        await expect(canvas.getByRole("combobox", { name: "Day" })).toHaveFocus();

        // A second press brings the steps back.
        await clickPointer(readout());
        await expect(readout()).toHaveAttribute("aria-expanded", "false");
        await expect(canvas.getByRole("group", { name: "Step time" })).toBeVisible();

        // So does Go, which leaves the focus on the readout: the button it was on is gone.
        await clickPointer(readout());
        await pressKeys("{Tab}");
        await pressKeys("081500");
        await pressKeys("{Enter}");
        await waitFor(() => expect(canvas.getByRole("group", { name: "Step time" })).toBeVisible());
        await expect(readout()).toHaveAccessibleName("Showing Fri 11 Dec, 08:15:00. Go to a time");
        await expect(readout()).toHaveFocus();
    },
});
