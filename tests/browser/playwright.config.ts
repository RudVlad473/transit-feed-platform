import { defineConfig, devices } from "@playwright/test";

// The console is published by the one-command cluster on this host port (deploy/k3d/cluster.yaml).
export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  // The @emulator specs publish to the test broker, which only test mode has;
  // scripts/cluster/test_mode/run_stack_tests.fish applies it and sets the variable.
  grepInvert: process.env.FEED_TEST_MODE === "1" ? undefined : /@emulator/,
  fullyParallel: false,
  workers: 1,
  // The data is the live HSL feed, so one retry absorbs a quiet minute or a slow tile fetch.
  retries: 1,
  // EP-14's project-wide limits, not a case's need: the cases that set none of their own took 6 to 25 s
  // (2026-12-04 and 05).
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
          // Headless Chromium has no GPU: these two arguments give it software WebGL (SwiftShader)
          // so MapLibre and deck.gl can create their context and the map canvas initialises.
          args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        },
      },
    },
  ],
});
