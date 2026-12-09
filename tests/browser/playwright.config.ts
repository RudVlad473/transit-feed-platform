import { defineConfig, devices } from "@playwright/test";

/*
 * The nonprod cluster publishes the console on this port (deploy/k3d/cluster.yaml), forwarded here
 * by the SSH tunnel.
 */
export default defineConfig({
    testDir: "specs",
    testMatch: "*.spec.ts",
    fullyParallel: false,
    workers: 1,
    /*
     * EP-14's project-wide limits, not a case's need: the cases that set none of their own took 6 to 25 s
     * (2026-12-04 and 05).
     */
    timeout: 180_000,
    globalTimeout: 900_000,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://127.0.0.1:18473",
        screenshot: "on",
        trace: "retain-on-failure",
    },
    projects: [
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                launchOptions: {
                    /*
                     * Headless Chromium has no GPU: these two arguments give it software WebGL (SwiftShader)
                     * so MapLibre and deck.gl can create their context and the map canvas initialises.
                     */
                    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
                },
            },
        },
    ],
});
