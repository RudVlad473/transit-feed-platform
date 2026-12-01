import { describe, expect, it } from "vitest";

import { isDebugRequested } from "./debug-flag";

describe("isDebugRequested", () => {
    it.each(["?debug=1", "?a=b&debug=1", "?metrics", "?metrics=1"])("is on for %j", (search) => {
        expect(isDebugRequested(search)).toBe(true);
    });

    it.each(["", "?debug", "?debug=0", "?debug=10", "?debugx=1", "?a=metrics", "?metric"])(
        "is off for %j",
        (search) => {
            expect(isDebugRequested(search)).toBe(false);
        },
    );
});
