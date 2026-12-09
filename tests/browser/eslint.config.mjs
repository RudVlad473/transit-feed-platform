/*
 * Lints the browser specs on the project's shared TypeScript rules (shared/base/eslint.ts, the same base the
 * console client extends) and adds the Playwright plugin. The perf scripts in perf/ are plain JavaScript run
 * by node, so, like the config files, they get only the base's untyped rules.
 */
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";
import checkFile from "eslint-plugin-check-file";
import importX from "eslint-plugin-import-x";
import playwright from "eslint-plugin-playwright";
import preferArrowFunctions from "eslint-plugin-prefer-arrow-functions";
import tseslint from "typescript-eslint";

import { eslintBase, TEST_TITLE_OPTIONS } from "../../shared/base/eslint.ts";

export default defineConfig([
    { ignores: ["playwright-report/**", "test-results/**"] },

    ...eslintBase({
        tseslint,
        importX,
        stylistic,
        preferArrowFunctions,
        checkFile,
        tsconfigRootDir: import.meta.dirname,
        allowDefaultProject: ["*.config.mjs", "perf/*.mjs"],
        untypedFiles: ["*.config.mjs", "perf/*.mjs"],
        sourceGlob: "**/*.{ts,mjs}",
        folderGlob: "**/",
    }),

    {
        ...playwright.configs["flat/recommended"],
        files: ["specs/**/*.spec.ts"],
        rules: {
            ...playwright.configs["flat/recommended"].rules,
            /*
             * A CSS or class selector breaks without a word when the markup changes: it did on 2026-11-29,
             * when the Tailwind change removed the class names the smoke spec selected by.
             */
            "playwright/no-raw-locators": "error",
            "playwright/valid-title": ["error", TEST_TITLE_OPTIONS],
        },
    },
]);
