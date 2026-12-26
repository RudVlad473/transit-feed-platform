/**
 * The two sizes every story is a test at and every shared component's baseline image is taken at.
 * vite.config.ts and playwright.config.ts name their projects after them.
 */
export const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    phone: { width: 390, height: 844 },
} as const;
