import { defineConfig, devices } from "@playwright/test";

const CHROMIUM = {
    ...devices["Desktop Chrome"],
    launchOptions: {
        /*
         * Headless Chromium has no GPU: these two arguments give it software WebGL (SwiftShader)
         * so MapLibre and deck.gl can create their context and the map canvas initialises.
         */
        args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
};

/*
 * The nonprod cluster publishes the console on this port (deploy/k3d/cluster.yaml), forwarded here
 * by the SSH tunnel.
 */
export default defineConfig({
    testMatch: "*.spec.ts",
    fullyParallel: false,
    workers: 1,
    // EP-14's limit on one invocation. The whole suite takes longer, so it runs as one invocation per project.
    globalTimeout: 900_000,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://127.0.0.1:18473",
        screenshot: "on",
        trace: "retain-on-failure",
    },
    /*
     * One project per cause of a case's duration, each with its own folder, so a spec belongs to a project by
     * where it is; a spec outside these folders runs in none. A `timeout` is the project's slowest passing case
     * of three runs on nonprod (2026-12-09 and 10) times 1.5, rounded up to 10 s and at most 180 s (EP-14);
     * a case that sets its own longer budget keeps it.
     */
    projects: [
        // Opens the page only: slowest 12.9 s.
        { name: "page-load", testDir: "specs/page-load", timeout: 20_000, retries: 0, use: CHROMIUM },
        // Publishes a scenario and waits for it on the page: slowest 50.9 s.
        { name: "scenario-map", testDir: "specs/scenario-map", timeout: 80_000, retries: 0, use: CHROMIUM },
        // Publishes a scenario and reads it back from the Kafka topics: slowest 165 s.
        { name: "scenario-log", testDir: "specs/scenario-log", timeout: 180_000, retries: 0, use: CHROMIUM },
        // Runs a property over generated scenarios, each through the whole stack: slowest 298 s.
        { name: "property", testDir: "specs/property", timeout: 180_000, retries: 0, use: CHROMIUM },
        // Walks the map's zoom for building tiles, every frame drawn in software: slowest 78 s.
        { name: "building-tiles", testDir: "specs/building-tiles", timeout: 120_000, retries: 0, use: CHROMIUM },
    ],
});
