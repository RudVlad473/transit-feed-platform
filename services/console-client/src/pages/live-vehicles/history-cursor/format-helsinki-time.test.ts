import { describe, expect, it } from "vitest";

import {
    formatDistanceBeforeNow,
    formatHelsinkiDay,
    formatHelsinkiMoment,
    formatHelsinkiTime,
    formatHelsinkiWeekday,
    formatTrackStart,
    formatTypedMoment,
    readTypedInstant,
} from "./format-helsinki-time";

describe("formatHelsinkiMoment", () => {
    it.each([
        ["a winter moment, two hours ahead of UTC", "2026-12-11T06:15:00Z", "Fri 11 Dec, 08:15:00"],
        ["a summer moment, three hours ahead of UTC", "2026-07-01T09:00:00Z", "Wed \u20071 Jul, 12:00:00"],
        ["the repeated hour before the clocks go back", "2026-10-25T00:30:00Z", "Sun 25 Oct, 03:30:00"],
        ["the repeated hour after the clocks went back", "2026-10-25T01:30:00Z", "Sun 25 Oct, 03:30:00"],
        ["a day of one digit, held as wide as two", "2026-12-05T12:32:07Z", "Sat \u20075 Dec, 14:32:07"],
        ["the first second of a day", "2026-12-10T22:00:00Z", "Fri 11 Dec, 00:00:00"],
    ])("writes %s", (_name, moment, written) => {
        const text = formatHelsinkiMoment(Date.parse(moment));

        expect(text).toBe(written);
    });
});

describe("formatHelsinkiDay, formatHelsinkiTime and formatTrackStart", () => {
    it.each([
        ["formatHelsinkiDay", formatHelsinkiDay, "2026-12-11T06:15:00Z", "Fri 11 Dec"],
        ["formatHelsinkiDay of a day of one digit", formatHelsinkiDay, "2026-12-05T06:15:00Z", "Sat 5 Dec"],
        ["formatHelsinkiTime", formatHelsinkiTime, "2026-12-11T06:15:00Z", "08:15:00"],
        ["formatHelsinkiTime in summer", formatHelsinkiTime, "2026-07-01T09:00:00Z", "12:00:00"],
        ["formatTrackStart", formatTrackStart, "2026-12-11T06:15:00Z", "Fri 11, 08:15"],
        ["formatHelsinkiWeekday", formatHelsinkiWeekday, "2026-12-11T06:15:00Z", "Fri"],
        [
            "formatHelsinkiWeekday of a day that has not begun in UTC",
            formatHelsinkiWeekday,
            "2026-12-10T22:00:00Z",
            "Fri",
        ],
    ])("writes the form of %s", (_name, format, moment, written) => {
        const text = format(Date.parse(moment));

        expect(text).toBe(written);
    });
});

describe("formatTypedMoment", () => {
    it.each([
        ["a typed day and time", "2026-12-11T08:15:00", "Fri 11 Dec, 08:15:00"],
        ["a day of one digit, held as wide as two", "2026-12-05T14:32:07", "Sat \u20075 Dec, 14:32:07"],
        ["the first second of a day", "2026-12-11T00:00:00", "Fri 11 Dec, 00:00:00"],
        ["a time the spring's clock change skips, as typed", "2027-03-28T03:30:00", "Sun 28 Mar, 03:30:00"],
    ])("writes %s", (_name, localTime, written) => {
        const text = formatTypedMoment(localTime);

        expect(text).toBe(written);
    });
});

describe("readTypedInstant", () => {
    it.each([
        ["a winter time, two hours ahead of UTC", "2026-12-11T08:15:00", "2026-12-11T06:15:00Z"],
        ["a summer time, three hours ahead of UTC", "2026-07-01T12:00:00", "2026-07-01T09:00:00Z"],
        ["the last hour before the clocks go forward", "2027-03-28T02:30:00", "2027-03-28T00:30:00Z"],
        ["the first hours after the clocks went forward", "2027-03-28T05:00:00", "2027-03-28T02:00:00Z"],
        ["the first hours after the clocks went back", "2026-10-25T05:00:00", "2026-10-25T03:00:00Z"],
    ])("reads %s", (_name, localTime, instant) => {
        const atMs = readTypedInstant(localTime);

        expect(atMs).toBe(Date.parse(instant));
    });
});

describe("formatDistanceBeforeNow", () => {
    // 2026-12-12T12:32:07Z.
    const NOW_MS = 1797078727000;

    it.each([
        [0, "0 s before now"],
        [59, "59 s before now"],
        [60, "1 min before now"],
        [3600, "1 h before now"],
        [86_400 + 6 * 3600 + 17 * 60 + 5, "1 day 6 h 17 min before now"],
        [172_800, "2 days before now"],
    ])("writes a moment %i s back", (seconds, written) => {
        const text = formatDistanceBeforeNow(NOW_MS - seconds * 1000, NOW_MS);

        expect(text).toBe(written);
    });

    it("writes a moment the browser's clock puts after now as 0 s before it", () => {
        const text = formatDistanceBeforeNow(NOW_MS + 5000, NOW_MS);

        expect(text).toBe("0 s before now");
    });
});
