import { describe, expect, it } from "vitest";

import { resolveClasses } from "./resolve-classes";

describe("resolveClasses", () => {
    it("drops the earlier of two classes that set one property", () => {
        const classes = resolveClasses("px-3", "px-2");

        expect(classes).toBe("px-2");
    });

    it("keeps a project type size beside a project colour", () => {
        const classes = resolveClasses("text-title", "text-ink");

        expect(classes).toBe("text-title text-ink");
    });
});
