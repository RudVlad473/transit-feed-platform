import { expect } from "storybook/test";

import preview from "#.storybook/preview";

import { StatusSection } from "./status-section";

const STALE_COLOUR = "rgb(245, 184, 61)";

const meta = preview.meta({
    component: StatusSection,
    args: {
        staleness: { kind: "reporting", isStale: false, labelSeconds: 2 },
        isPast: false,
        eventToScreenSeconds: 4.1,
        ingestToScreenSeconds: 3.4,
    },
});

export const Live = meta.story({
    play: async ({ canvas }) => {
        const status = canvas.getByRole("status");

        await expect(canvas.getByRole("heading", { level: 1, name: "HSL live vehicles" })).toBeVisible();
        // The word alone is announced: seconds inside it would be spoken every second.
        await expect(status).toHaveTextContent(/^Live$/);
        await expect(canvas.getByText("Last data 2 s ago")).toBeVisible();
        await expect(status).not.toContainElement(canvas.getByText("Last data 2 s ago"));
        await expect(canvas.getByText("Event to screen 4.1 s · Received to screen 3.4 s")).toBeVisible();
        await expect(
            canvas.getByText(
                "Averages over 60 s. Both include the 3 s playback delay, except for a report that arrives after it.",
            ),
        ).toBeVisible();
        const dot = status.querySelector<HTMLElement>("[aria-hidden]") ?? status;
        await expect(getComputedStyle(dot).animationName).toBe("live-pulse");
    },
});

export const NoData = meta.story({
    args: {
        staleness: { kind: "no-data", isStale: false, labelSeconds: 3 },
        eventToScreenSeconds: null,
        ingestToScreenSeconds: null,
    },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("status")).toHaveTextContent(/^No data yet$/);
        await expect(canvas.queryByText(/^Last data/)).not.toBeInTheDocument();
        await expect(canvas.getByText("Event to screen – · Received to screen –")).toBeVisible();
    },
});

export const Stale = meta.story({
    args: { staleness: { kind: "reporting", isStale: true, labelSeconds: 14 } },
    play: async ({ canvas }) => {
        const status = canvas.getByRole("status");

        await expect(status).toHaveTextContent(/^Stale$/);
        await expect(getComputedStyle(canvas.getByText("Stale")).color).toBe(STALE_COLOUR);
        await expect(canvas.getByText("Last data 14 s ago")).toBeVisible();
    },
});

export const Past = meta.story({
    args: { isPast: true },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("status")).toHaveTextContent(/^Live feed OK$/);
        await expect(canvas.getByText("Last data 2 s ago")).toBeVisible();
        await expect(canvas.getByText("Latency applies to the live view only.")).toBeVisible();
        await expect(canvas.getByText("Back to live resumes it.")).toBeVisible();
        await expect(canvas.queryByText(/^Event to screen/)).not.toBeInTheDocument();
    },
});

export const PastStale = meta.story({
    args: { isPast: true, staleness: { kind: "reporting", isStale: true, labelSeconds: 14 } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("status")).toHaveTextContent(/^Live feed stale$/);
        await expect(getComputedStyle(canvas.getByText("Live feed stale")).color).toBe(STALE_COLOUR);
    },
});

export const PastNoData = meta.story({
    args: { isPast: true, staleness: { kind: "no-data", isStale: true, labelSeconds: 14 } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("status")).toHaveTextContent(/^No data yet$/);
    },
});
