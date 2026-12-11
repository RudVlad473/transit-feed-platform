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
 * Every case needs the nonprod cluster, which reads only the test broker, so it runs under
 * `mise run nonprod:run`. The cluster publishes the console on this port (deploy/k3d/cluster.yaml),
 * forwarded here by the SSH tunnel.
 */
export default defineConfig({
    testMatch: "*.spec.ts",
    fullyParallel: false,
    workers: 1,
    // The limit on one invocation. Measured 2026-12-10: all projects, run one by one, took 9 min 13 s.
    globalTimeout: 900_000,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://127.0.0.1:18473",
        screenshot: "on",
        trace: "retain-on-failure",
    },
    /*
     * One project per cause of a case's duration; none retries, since a retry could hide a failure.
     *
     * Each has its own folder, so a spec belongs to a project by where it is; a spec outside these folders
     * runs in none. A `timeout` is the project's slowest passing case measured on nonprod (2026-12-09 and
     * 10) times 1.5, rounded up to 10 s and at most 180 s; a case that sets its own longer budget keeps it.
     * A machine that gives the browser too little CPU, or stalls on its disk, can make a case exceed it.
     */
    projects: [
        /*
         * Opens the page only: slowest 20.0 s, setup and body of "axe finds no violation with the Staleness
         * banner up" in a browser gate run right after `gate:full` (build/browser-timeouts-041/R01).
         */
        { name: "page-load", testDir: "specs/page-load", timeout: 30_000, retries: 0, use: CHROMIUM },
        /*
         * Publishes a scenario and waits for it on the page: slowest 66 s, "axe finds no violation with the
         * Staleness banner down" in a browser gate run
         * (build/browser-timeouts-041/2026-12-10/gate-browser-041.log).
         */
        { name: "scenario-map", testDir: "specs/scenario-map", timeout: 100_000, retries: 0, use: CHROMIUM },
        // Runs a property over generated scenarios, each through the whole stack: slowest 49.7 s.
        { name: "property", testDir: "specs/property", timeout: 80_000, retries: 0, use: CHROMIUM },
        // Walks the map's zoom for building tiles, every frame drawn in software: slowest 78 s.
        { name: "building-tiles", testDir: "specs/building-tiles", timeout: 120_000, retries: 0, use: CHROMIUM },
    ],
});
