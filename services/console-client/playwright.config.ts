import { defineConfig, devices } from "@playwright/test";

import { VIEWPORTS } from "./.storybook/viewports";

const ADDRESS = { host: "127.0.0.1", port: "18480" } as const;
const SERVER = `http://${ADDRESS.host}:${ADDRESS.port}`;

/*
 * The visual comparison of the shared components: each story of shared/ui against its committed image,
 * at both viewports. It serves the built Storybook and needs no cluster. The images are made and
 * compared on one machine, since another font rasteriser draws other pixels; CI does not run it.
 */
export default defineConfig({
    testDir: "visual",
    testMatch: "*.spec.ts",
    snapshotPathTemplate: "{testDir}/baselines/{projectName}/{arg}{ext}",
    // A story with no image fails until someone asks for one with --update-snapshots.
    updateSnapshots: "none",
    /*
     * Playwright lets a pixel differ by 0.2 of the colour range by default, which hides a small change
     * of a dark colour. It also never counts an anti-aliased pixel, and at one device pixel per CSS
     * pixel a 2 px larger radius of a filled button changes nothing else: each CSS pixel is two by two.
     */
    expect: { toHaveScreenshot: { threshold: 0, scale: "device" } },
    reporter: "list",
    use: { baseURL: SERVER },
    webServer: {
        command: `pnpm exec vite preview --outDir storybook-static --host ${ADDRESS.host} --port ${ADDRESS.port} --strictPort`,
        url: `${SERVER}/index.json`,
        // A server that is already there could be serving another build.
        reuseExistingServer: false,
    },
    projects: Object.entries(VIEWPORTS).map(([name, viewport]) => ({
        name,
        use: { ...devices["Desktop Chrome"], viewport, deviceScaleFactor: 2 },
    })),
});
