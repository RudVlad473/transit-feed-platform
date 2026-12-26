import { PROJECT_SETTINGS } from "@/shared/config";

import { formatHelsinkiDay, toHelsinkiClock } from "./format-helsinki-time";

/** A day "Go to" offers: its Helsinki date as `2026-12-10`, and what the list shows for it. */
export type DayOption = { readonly value: string; readonly label: string };

const DAY_SECONDS = 86_400;

const calculateSecondsOfDay = (atMs: number): number => {
    const { hour, minute, second } = toHelsinkiClock(atMs);
    return Number(hour) * 3600 + Number(minute) * 60 + Number(second);
};

/** The midnight that begins the Helsinki day of the instant. */
const calculateMidnight = (atMs: number): number => {
    const wholeSecondMs = Math.floor(atMs / 1000) * 1000;
    const candidateMs = wholeSecondMs - calculateSecondsOfDay(wholeSecondMs) * 1000;
    // A clock change between the two leaves the candidate off by it: just after midnight, or just before.
    const offSeconds = calculateSecondsOfDay(candidateMs);
    return candidateMs - (offSeconds < DAY_SECONDS / 2 ? offSeconds : offSeconds - DAY_SECONDS) * 1000;
};

/** The Helsinki midnights after `fromMs` and up to `toMs`, oldest first. */
export const calculateHelsinkiMidnights = (fromMs: number, toMs: number): readonly number[] => {
    const midnights: number[] = [];
    for (let atMs = calculateMidnight(toMs); atMs > fromMs; atMs = calculateMidnight(atMs - 1000)) {
        midnights.unshift(atMs);
    }
    return midnights;
};

// The history's days, and one more: a span of N times 24 h that starts during a day touches N + 1 dates.
const DAY_COUNT = PROJECT_SETTINGS.history.days + 1;

const RELATIVE_LABELS = ["Today", "Yesterday"];

/** The days the history can hold a moment of, newest first. */
export const createDayOptions = (nowMs: number): readonly DayOption[] => {
    const options: DayOption[] = [];
    let midnightMs = calculateMidnight(nowMs);
    for (let back = 0; back < DAY_COUNT; back += 1) {
        options.push({
            value: toHelsinkiClock(midnightMs).date,
            label: RELATIVE_LABELS[back] ?? formatHelsinkiDay(midnightMs),
        });
        midnightMs = calculateMidnight(midnightMs - 1000);
    }
    return options;
};
