import { describe, expect, it } from "vitest";

import { createPastPicture } from "./past-picture";

/*
 * 2026-12-11T06:14:00Z is 1796969640000 ms. The two points are 8 s apart, under project.toml's
 * trail.max_gap_seconds, so they are one trail; the moment is 60 s after the first.
 */
const ONE_VEHICLE =
    '{"at":"2026-12-11T06:15:00Z","vehicles":[{"operator_id":"0055","vehicle_number":"01216","mode":"tram",' +
    '"ingest_time_ms":1796969648000,"points":[[1796969640000,60.17,24.94],[1796969648000,60.1705,24.94]]}],' +
    '"halts":[],"ended_halts":[]}';

// The same Vehicle, halted from its second point on.
const ONE_HALTED_VEHICLE = ONE_VEHICLE.replace(
    '"halts":[]',
    '"halts":[{"operator_id":"0055","vehicle_number":"01216","mode":"tram","event_time":"2026-12-11T06:14:08Z",' +
        '"latitude":60.1705,"longitude":24.94}]',
);

describe("createPastPicture", () => {
    it("draws each Vehicle's trail with the playhead at the Snapshot's moment", () => {
        const picture = createPastPicture(ONE_VEHICLE);

        expect(picture).toEqual({
            atMs: 1796969700000,
            trails: [
                {
                    key: "0055/01216",
                    mode: "tram",
                    path: [
                        [24.94, 60.17],
                        [24.94, 60.1705],
                    ],
                    eventSeconds: [0, 8],
                },
            ],
            haltRings: [],
            playheadSeconds: 60,
        });
    });

    it("draws a ring for a Vehicle halted at the moment, on the trails' timeline", () => {
        const picture = createPastPicture(ONE_HALTED_VEHICLE);

        expect(picture?.haltRings).toEqual([
            { key: "0055/01216", mode: "tram", position: [24.94, 60.1705], startSeconds: 8, endSeconds: 1e9 },
        ]);
    });

    it("stands at 0 with nothing to draw for a moment with no Vehicles", () => {
        const picture = createPastPicture('{"at":"2026-12-11T06:15:00Z","vehicles":[],"halts":[],"ended_halts":[]}');

        expect(picture).toEqual({ atMs: 1796969700000, trails: [], haltRings: [], playheadSeconds: 0 });
    });

    it("gives no picture for a text that is not JSON", () => {
        const picture = createPastPicture("<html></html>");

        expect(picture).toBeNull();
    });
});
