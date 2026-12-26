/*
 * Every form in which the page writes a time. All are Helsinki's, whatever the visitor's own zone, and in the page's own
 * words and order, so the locale is fixed and the parts are put together here.
 */

const WORDS = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Helsinki",
    weekday: "short",
    day: "numeric",
    month: "short",
});

const DIGITS = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
});

// As wide as a digit, so the full form does not change its width from the 9th to the 10th of a month.
const FIGURE_SPACE = "\u2007";

const toParts = (formatter: Intl.DateTimeFormat, atMs: number) => {
    const parts = new Map(formatter.formatToParts(atMs).map((part) => [part.type, part.value]));
    return (type: Intl.DateTimeFormatPartTypes): string => parts.get(type) ?? "";
};

/** The Helsinki date and wall-clock time of an instant, each number as the two or four digits it is written with. */
export const toHelsinkiClock = (atMs: number) => {
    const part = toParts(DIGITS, atMs);
    return {
        date: `${part("year")}-${part("month")}-${part("day")}`,
        hour: part("hour"),
        minute: part("minute"),
        second: part("second"),
    };
};

/** `Fri 11 Dec` */
export const formatHelsinkiDay = (atMs: number): string => {
    const part = toParts(WORDS, atMs);
    return `${part("weekday")} ${part("day")} ${part("month")}`;
};

/** `08:15:00` */
export const formatHelsinkiTime = (atMs: number): string => {
    const { hour, minute, second } = toHelsinkiClock(atMs);
    return `${hour}:${minute}:${second}`;
};

/** `08:15` */
export const formatHelsinkiMinute = (atMs: number): string => {
    const { hour, minute } = toHelsinkiClock(atMs);
    return `${hour}:${minute}`;
};

/** `2026-12-11T08:15:00`, the form console-server takes a typed day and time in. */
export const formatHelsinkiLocalTime = (atMs: number): string =>
    `${toHelsinkiClock(atMs).date}T${formatHelsinkiTime(atMs)}`;

const joinMoment = (atMs: number, time: string): string => {
    const part = toParts(WORDS, atMs);
    const day = part("day").padStart(2, FIGURE_SPACE);
    return `${part("weekday")} ${day} ${part("month")}, ${time}`;
};

/** `Fri 11 Dec, 08:15:00` */
export const formatHelsinkiMoment = (atMs: number): string => joinMoment(atMs, formatHelsinkiTime(atMs));

/** The same form for a day and time as typed, `2026-12-11T08:15:00`, which has no instant yet. */
export const formatTypedMoment = (localTime: string): string => {
    const [date = "", time = ""] = localTime.split("T");
    // Noon by UTC is that same day in Helsinki.
    return joinMoment(Date.parse(`${date}T12:00:00Z`), time);
};

/**
 * The instant a typed day and time stands for, for what is shown before or without the server's answer; the server
 * reads the time for the lookup itself. Of an hour that a clock change writes twice it gives one of the two.
 */
export const readTypedInstant = (localTime: string): number => {
    const asUtcMs = Date.parse(`${localTime}Z`);
    const readOffsetMs = (atMs: number): number => Date.parse(`${formatHelsinkiLocalTime(atMs)}Z`) - atMs;
    // The offset at a first guess can be that of the other side of a clock change; at the second guess it is not.
    return asUtcMs - readOffsetMs(asUtcMs - readOffsetMs(asUtcMs));
};

/** `Fri` */
export const formatHelsinkiWeekday = (atMs: number): string => toParts(WORDS, atMs)("weekday");

/** `Fri 11, 08:15`, where the time track begins. */
export const formatTrackStart = (atMs: number): string => {
    const part = toParts(WORDS, atMs);
    const { hour, minute } = toHelsinkiClock(atMs);
    return `${part("weekday")} ${part("day")}, ${hour}:${minute}`;
};

/** How far back a moment lies: in seconds under a minute, then in days, hours and minutes. */
export const formatDistanceBeforeNow = (atMs: number, nowMs: number): string => {
    const seconds = Math.max(0, Math.round((nowMs - atMs) / 1000));
    if (seconds < 60) {
        return `${String(seconds)} s before now`;
    }
    const days = Math.floor(seconds / 86_400);
    const hours = Math.floor((seconds % 86_400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const parts = [
        days > 0 ? `${String(days)} ${days === 1 ? "day" : "days"}` : "",
        hours > 0 ? `${String(hours)} h` : "",
        minutes > 0 ? `${String(minutes)} min` : "",
    ];
    return `${parts.filter((part) => part !== "").join(" ")} before now`;
};
