import { describe, expect, it } from "vitest";

import type { CursorTarget } from "./cursor-kind";
import { formatCursorMoment } from "./format-cursor-moment";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = 1796992327000;

describe("formatCursorMoment", () => {
    it.each([
        ["the present while live", { kind: "live" }, "Fri 11 Dec, 14:32:07"],
        ["a past instant", { kind: "past", atMs: 1796969700000 }, "Fri 11 Dec, 08:15:00"],
        [
            "what was typed until its instant is known",
            { kind: "past", localTime: "2026-12-10T23:59:59", fromAtMs: 1796969700000 },
            "Thu 10 Dec, 23:59:59",
        ],
    ] as const satisfies readonly (readonly [string, CursorTarget, string])[])(
        "writes %s",
        (_name, target, written) => {
            const text = formatCursorMoment(target, PRESENT_MS);

            expect(text).toBe(written);
        },
    );
});
