import { describe, expect, it } from "vitest";

import { supportsWebgl2 } from "./supports-webgl2";

describe("supportsWebgl2", () => {
    it.each([
        { name: "is false when the canvas gives no context", context: null, expected: false },
        { name: "is true when the canvas gives a context", context: {}, expected: true },
    ])("$name", ({ context, expected }) => {
        const createCanvas = () => ({ getContext: (id: string) => (id === "webgl2" ? context : {}) });

        const isSupported = supportsWebgl2(createCanvas);

        expect(isSupported).toBe(expected);
    });
});
