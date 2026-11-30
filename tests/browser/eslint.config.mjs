/* Lints the browser specs with the Playwright plugin. The rest of the TypeScript preset (Prettier, arrow-only
 * functions) belongs to services/console-client and is not applied to this separate project. */
import { defineConfig } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import tseslint from "typescript-eslint";

export default defineConfig([
    { ignores: ["playwright-report/**", "test-results/**"] },
    ...tseslint.configs.recommended,
    // A braceless `if (x) return y;` hides a second statement added under it; every branch has braces.
    { rules: { curly: ["error", "all"] } },
    {
        ...playwright.configs["flat/recommended"],
        files: ["*.spec.ts"],
        rules: {
            ...playwright.configs["flat/recommended"].rules,
            // A CSS or class selector breaks without a word when the markup changes: it did on 2026-11-29,
            // when the Tailwind change removed the class names the smoke spec selected by.
            "playwright/no-raw-locators": "error",
        },
    },
]);
