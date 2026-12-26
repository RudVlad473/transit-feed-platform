import { describe, expect, it } from "vitest";

import { resolveClasses } from "./resolve-classes";

describe("resolveClasses", () => {
    it("drops the earlier of two classes that set one property", () => {
        const classes = resolveClasses("px-3", "px-2");

        expect(classes).toBe("px-2");
    });

    it.each([
        ["type size", "text-title", "text-ink"],
        ["text shadow", "text-shadow-over-map", "text-shadow-ink"],
        ["background image", "bg-canvas", "bg-time-scrim"],
        ["font weight", "font-serif", "font-page-bold"],
        ["shadow", "shadow-thumb-halo", "shadow-ink"],
    ])("keeps a project %s beside the colour or family that shares its prefix", (_, first, second) => {
        const classes = resolveClasses(first, second);

        expect(classes).toBe(`${first} ${second}`);
    });

    it("drops the earlier of two project radii", () => {
        const classes = resolveClasses("rounded-control", "rounded-panel");

        expect(classes).toBe("rounded-panel");
    });
});
