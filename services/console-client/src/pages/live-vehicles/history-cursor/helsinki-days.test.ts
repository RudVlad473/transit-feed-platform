import { describe, expect, it } from "vitest";

import { calculateHelsinkiMidnights, createDayOptions } from "./helsinki-days";

describe("calculateHelsinkiMidnights", () => {
    it.each([
        [
            "the clocks going back, a day of 25 hours",
            "2026-10-24T12:00:00Z",
            "2026-10-27T12:00:00Z",
            ["2026-10-24T21:00:00.000Z", "2026-10-25T22:00:00.000Z", "2026-10-26T22:00:00.000Z"],
        ],
        [
            "the clocks going forward, a day of 23 hours",
            "2027-03-27T12:00:00Z",
            "2027-03-29T12:00:00Z",
            ["2027-03-27T22:00:00.000Z", "2027-03-28T21:00:00.000Z"],
        ],
        ["no clock change", "2026-12-11T12:00:00.500Z", "2026-12-12T12:00:00.500Z", ["2026-12-11T22:00:00.000Z"]],
    ])("gives the midnights of a span with %s", (_name, from, to, midnights) => {
        const found = calculateHelsinkiMidnights(Date.parse(from), Date.parse(to));

        expect(found.map((atMs) => new Date(atMs).toISOString())).toEqual(midnights);
    });

    it("leaves out a midnight at the start of the span and keeps one at its end", () => {
        const found = calculateHelsinkiMidnights(
            Date.parse("2026-12-10T22:00:00Z"),
            Date.parse("2026-12-11T22:00:00Z"),
        );

        expect(found).toEqual([Date.parse("2026-12-11T22:00:00Z")]);
    });
});

describe("createDayOptions", () => {
    it("gives the eight days the seven days of history can touch, the newest first", () => {
        const options = createDayOptions(Date.parse("2026-12-12T12:32:07Z"));

        expect(options).toEqual([
            { value: "2026-12-12", label: "Today" },
            { value: "2026-12-11", label: "Yesterday" },
            { value: "2026-12-10", label: "Thu 10 Dec" },
            { value: "2026-12-09", label: "Wed 9 Dec" },
            { value: "2026-12-08", label: "Tue 8 Dec" },
            { value: "2026-12-07", label: "Mon 7 Dec" },
            { value: "2026-12-06", label: "Sun 6 Dec" },
            { value: "2026-12-05", label: "Sat 5 Dec" },
        ]);
    });

    it("begins with the new day once it is past midnight in Helsinki", () => {
        const options = createDayOptions(Date.parse("2026-12-11T22:30:00Z"));

        expect(options.slice(0, 2)).toEqual([
            { value: "2026-12-12", label: "Today" },
            { value: "2026-12-11", label: "Yesterday" },
        ]);
    });

    it("counts days, not hours, back across the clocks going back", () => {
        const options = createDayOptions(Date.parse("2026-10-26T12:00:00Z"));

        expect(options.slice(0, 3)).toEqual([
            { value: "2026-10-26", label: "Today" },
            { value: "2026-10-25", label: "Yesterday" },
            { value: "2026-10-24", label: "Sat 24 Oct" },
        ]);
    });
});
