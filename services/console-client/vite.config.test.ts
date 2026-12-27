import { afterEach, describe, expect, it, vi } from "vitest";

import { findApiOrigin } from "./vite.config";

describe("findApiOrigin", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("gives the tunnel to nonprod when CONSOLE_API_ORIGIN is empty", () => {
        vi.stubEnv("VERCEL", "");
        vi.stubEnv("CONSOLE_API_ORIGIN", "");

        const origin = findApiOrigin();

        expect(origin).toBe("http://127.0.0.1:18473");
    });
});
