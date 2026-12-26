import { afterEach, describe, expect, it, vi } from "vitest";

import { getServerNowMs, useServerClockStore } from "./server-clock-store";

const receive = (offsetMs: number, roundTripMs: number, takenAtMs: number): void => {
    useServerClockStore.getState().receiveClockSample({ offsetMs, roundTripMs }, takenAtMs);
};

describe("useServerClockStore", () => {
    afterEach(() => {
        useServerClockStore.setState(useServerClockStore.getInitialState());
        vi.useRealTimers();
    });

    it("gives the server's present as the browser's clock plus the offset", () => {
        vi.useFakeTimers({ now: 1796969700000 });
        receive(2500, 20, 1796969700000);

        const presentMs = getServerNowMs();

        expect(presentMs).toBe(1796969702500);
    });

    it("has no offset before the first sample", () => {
        const { offsetMs } = useServerClockStore.getState();

        expect(offsetMs).toBeNull();
    });

    it("keeps the offset of the smallest round trip when a slower sample follows", () => {
        receive(4400, 80, 1000);

        receive(4000, 150, 2000);

        expect(useServerClockStore.getState().offsetMs).toBe(4400);
    });

    it("keeps a sample that was taken exactly five minutes before the newest", () => {
        receive(4400, 80, 1000);

        receive(4000, 150, 301000);

        expect(useServerClockStore.getState().offsetMs).toBe(4400);
    });

    it("drops a sample taken more than five minutes before the newest, however good it was", () => {
        receive(4400, 80, 1000);

        receive(4000, 150, 301001);

        expect(useServerClockStore.getState().offsetMs).toBe(4000);
    });
});
