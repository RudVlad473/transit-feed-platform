import { defineMain } from "@storybook/react-vite/node";

export default defineMain({
    framework: "@storybook/react-vite",
    stories: ["../src/**/*.stories.tsx"],
    addons: ["@storybook/addon-vitest", "@storybook/addon-a11y"],
    core: { disableTelemetry: true },
});
