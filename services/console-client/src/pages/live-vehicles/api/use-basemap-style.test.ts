// eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest runs without globals here, so nothing else unmounts.
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useBasemapStyle } from "./use-basemap-style";

// A render suspended in `use` is only retried under jsdom when the act that saw it is async and awaited.
const mountAndSettle = async (mount: () => void): Promise<void> => {
    await act(async () => {
        mount();
        await Promise.resolve();
    });
};

describe("useBasemapStyle", () => {
    afterEach(cleanup);

    it("returns null on the first render, then the style without its label layers", async () => {
        const styleUrl = `data:application/json,${encodeURIComponent(
            '{"version":8,"sources":{},"layers":[{"id":"water","type":"fill"},{"id":"water_name","type":"symbol"}]}',
        )}`;
        const returned: unknown[] = [];

        await mountAndSettle(() => {
            renderHook(() => {
                returned.push(useBasemapStyle(styleUrl));
            });
        });

        await waitFor(() => {
            expect(returned.at(-1)).toEqual({ version: 8, sources: {}, layers: [{ id: "water", type: "fill" }] });
        });
        expect(returned[0]).toBeNull();
    });

    it("returns the style URL when the answer is not a style", async () => {
        const returned: unknown[] = [];

        await mountAndSettle(() => {
            renderHook(() => {
                returned.push(useBasemapStyle("data:application/json,%7B%7D"));
            });
        });

        await waitFor(() => {
            expect(returned.at(-1)).toBe("data:application/json,%7B%7D");
        });
    });
});
