import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";

import { useLatencyStore } from "../latency/latency-store";
import { useFrameLoop } from "./use-frame-loop";

test("leaves no latency figure standing once the map is gone", () => {
    const { unmount } = renderHook(() => {
        useFrameLoop({ deckRef: { current: null }, zoomRef: { current: 13 }, trailSeconds: 30 });
    });
    useLatencyStore.getState().receiveAverages({ eventToScreenSeconds: 4.1, ingestToScreenSeconds: 3.4 });

    unmount();

    expect(useLatencyStore.getState()).toMatchObject({ eventToScreenSeconds: null, ingestToScreenSeconds: null });
});
