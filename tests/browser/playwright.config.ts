import { defineConfig, devices } from "@playwright/test";

// The console is published by the one-command cluster on this host port (deploy/k3d/cluster.yaml).
export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  // The data is the live HSL feed, so one retry absorbs a quiet minute or a slow tile fetch.
  retries: 1,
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
