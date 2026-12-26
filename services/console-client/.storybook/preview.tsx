import addonA11y from "@storybook/addon-a11y";
import { definePreview } from "@storybook/react-vite";

import "../src/app/fonts";
import "../src/app/styles.css";

/** The two sizes every story is a test at; vite.config.ts gives each storybook project one of these names. */
const VIEWPORTS: Partial<Record<string, { width: number; height: number }>> = {
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
};

const VIEWPORT_OPTIONS = Object.fromEntries(
    Object.entries(VIEWPORTS).map(([name, size]) => [
        name,
        { name, styles: { width: `${String(size?.width)}px`, height: `${String(size?.height)}px` } },
    ]),
);

export default definePreview({
    addons: [addonA11y()],
    // The page's dark canvas, so that axe judges contrast against what the reader sees.
    decorators: [
        (Story) => (
            <div className="min-h-screen bg-canvas p-4 font-serif text-ink">
                <Story />
            </div>
        ),
    ],
    parameters: {
        layout: "fullscreen",
        a11y: { test: "error" },
        viewport: { options: VIEWPORT_OPTIONS },
    },
    /*
     * addon-vitest resizes the window to the story's viewport and, with none, to 1200x900 without a
     * word, which would leave a size untested and every story green.
     */
    beforeEach: ({ globals }) => {
        if (!("__vitest_browser__" in globalThis)) {
            return;
        }
        const viewport = globals.viewport as { value?: string } | undefined;
        const askedWidth = VIEWPORTS[viewport?.value ?? ""]?.width;
        if (window.innerWidth !== askedWidth) {
            throw new Error(
                `the story runs ${String(window.innerWidth)}px wide, not the width of the viewport "${String(viewport?.value)}"`,
            );
        }
    },
});
