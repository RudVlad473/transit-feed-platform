import { describe, expect, it } from "vitest";

import { isWebgl2Supported } from "./is-webgl2-supported";

describe("isWebgl2Supported", () => {
    it.each([
        { name: "is false when the canvas gives no context", context: null, expected: false },
        { name: "is true when the canvas gives a context", context: {}, expected: true },
    ])("$name", ({ context, expected }) => {
        const createCanvas = () => ({ getContext: (id: string) => (id === "webgl2" ? context : {}) });

        const isSupported = isWebgl2Supported(createCanvas);

        expect(isSupported).toBe(expected);
    });
});
