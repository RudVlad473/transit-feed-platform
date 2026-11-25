import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    // Random order from the first test (VER-06): a test that depends on another's state fails early.
    sequence: { shuffle: true },
  },
});
