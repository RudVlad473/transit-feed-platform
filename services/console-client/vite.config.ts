import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { parse } from "smol-toml";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/*
 * project.toml at the repository root holds the project-wide settings; the page and the tests get it
 * as the constant __PROJECT_SETTINGS__ (src/shared/config/project-settings.ts types it).
 */
const projectSettings = parse(readFileSync(fileURLToPath(new URL("../../project.toml", import.meta.url)), "utf8"));

/* For the stories of reduced motion (.storybook/motion.ts). */
const setReducedMotion: BrowserCommand<[isAsked: boolean]> = async ({ page }, isAsked) => {
    await page.emulateMedia({ reducedMotion: isAsked ? "reduce" : "no-preference" });
};

/*
 * The stories of .storybook/main.ts, each run as a test in a real browser at one of the viewports of
 * .storybook/preview.tsx.
 */
const storyProject = (viewport: "desktop" | "phone") => ({
    extends: true as const,
    plugins: [storybookTest({ configDir: ".storybook", initialGlobals: { viewport: { value: viewport } } })],
    // A part optimised only when a story first imports it reloads the run under its own tests.
    optimizeDeps: {
        include: [
            "@base-ui/react/button",
            "@base-ui/react/input",
            "@base-ui/react/select",
            "@base-ui/react/slider",
            "@base-ui/react/toggle",
        ],
    },
    test: {
        name: `storybook-${viewport}`,
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" as const }],
            commands: { setReducedMotion },
        },
    },
});

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: { __PROJECT_SETTINGS__: JSON.stringify(projectSettings) },
    test: {
        // Random order: a test that depends on another's state fails early.
        sequence: { shuffle: true },
        // EP-14's project-wide limit, not a case's need: the slowest case took 43 ms (2026-12-04).
        testTimeout: 180_000,
        projects: [
            {
                extends: true,
                test: { name: "unit", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
            },
            storyProject("desktop"),
            storyProject("phone"),
        ],
    },
});
