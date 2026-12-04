import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { parse } from "smol-toml";
import { defineConfig } from "vitest/config";

/*
 * project.toml at the repository root holds the project-wide settings; the page and the tests get it
 * as the constant __PROJECT_SETTINGS__ (src/shared/config/project-settings.ts types it).
 */
const projectSettings = parse(readFileSync(fileURLToPath(new URL("../../project.toml", import.meta.url)), "utf8"));

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: { __PROJECT_SETTINGS__: JSON.stringify(projectSettings) },
    test: {
        environment: "jsdom",
        // Random order: a test that depends on another's state fails early.
        sequence: { shuffle: true },
        // The 3 minutes of EP-14, above Vitest's 5 s. No case needs it: the slowest took 43 ms (2026-12-04).
        testTimeout: 180_000,
    },
});
