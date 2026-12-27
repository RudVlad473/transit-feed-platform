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

// The page of the working tree, served on this machine: [nonprod] page_port of project.toml.
const PAGE_URL = "http://127.0.0.1:18474";
// A deployed page to check instead, such as the one on Vercel.
const pageToCheck = process.env.CONSOLE_BASE_URL;

/*
 * The page built from the working tree and served here with vercel.json's headers, so an uncommitted change is
 * what gets tested. It asks nonprod's server through the SSH tunnel.
 */
const PAGE_SERVER = {
    command: "pnpm --dir ../../services/console-client run preview",
    url: PAGE_URL,
    // A server that is already there could be serving another build.
    reuseExistingServer: false,
    // The type check and the build took 4.4 to 6.5 s on an idle machine (2026-12-27); the rest is for a loaded one.
    timeout: 60_000,
    // A type error that stops the build is written to stdout.
    stdout: "pipe",
} as const;

/*
 * Every case needs the nonprod cluster, which reads only the test broker, so it runs under
 * `mise run nonprod:run`. CONSOLE_BASE_URL names another page to check, such as the public URL, and then
 * nothing is built or served here; a case that publishes a scenario still needs the tunnel to the test broker.
 */
export default defineConfig({
    ...(pageToCheck ? {} : { webServer: PAGE_SERVER }),
    testMatch: "*.spec.ts",
    fullyParallel: false,
    workers: 1,
    // The limit on one invocation. Measured 2026-12-26: scenario-map, the longest, ran 31 of its 34 cases in 15 min.
    globalTimeout: 1_500_000,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: pageToCheck ?? PAGE_URL,
        screenshot: "on",
        trace: "retain-on-failure",
    },
    /*
     * One project per cause of a case's duration; none retries, since a retry could hide a failure.
     *
     * Each has its own folder, so a spec belongs to a project by where it is; a spec outside these folders
     * runs in none. A `timeout` is the project's slowest passing case measured on nonprod (2026-12-09 and
     * 10) times 1.5, rounded up to 10 s and at most 180 s. A case that sets its own longer budget keeps it
     * and is not counted. A machine that gives the browser too little CPU, or stalls on its disk, can make a
     * case exceed its limit.
     */
    projects: [
        // Opens the page only: slowest 20.0 s (setup and body), on a machine still busy from `gate:full`.
        { name: "page-load", testDir: "specs/page-load", timeout: 30_000, retries: 0, use: CHROMIUM },
        // Publishes a scenario and waits for it on the page: slowest about 66 s.
        { name: "scenario-map", testDir: "specs/scenario-map", timeout: 100_000, retries: 0, use: CHROMIUM },
        // Runs a property over generated scenarios, each through the whole stack: slowest 49.7 s.
        { name: "property", testDir: "specs/property", timeout: 80_000, retries: 0, use: CHROMIUM },
        // Walks the map's zoom for building tiles, every frame drawn in software: slowest 78 s.
        { name: "building-tiles", testDir: "specs/building-tiles", timeout: 120_000, retries: 0, use: CHROMIUM },
    ],
});
