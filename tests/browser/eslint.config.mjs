/*
 * Lints the browser specs on the project's shared TypeScript rules (shared/base/eslint.ts, the same base the
 * console client extends) and adds the Playwright plugin. The perf scripts in drivers/perf/ are plain JavaScript
 * run by node, so, like the config files, they get only the base's untyped rules.
 */
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";
import checkFile from "eslint-plugin-check-file";
import importX from "eslint-plugin-import-x";
import playwright from "eslint-plugin-playwright";
import preferArrowFunctions from "eslint-plugin-prefer-arrow-functions";
import tseslint from "typescript-eslint";

import { eslintBase, NIL_COMPARISON, TEST_TITLE_OPTIONS } from "../../shared/base/eslint.ts";

/*
 * The layers call downwards only: specs/ say what must be true, dsl/ holds the steps they share, drivers/
 * reach the system. A spec may import a driver, which the four-layer testing preset forbids (the departure
 * is recorded in docs/engineering-practices/CONSTITUTION.md, Section 2).
 */
const SYSTEM_SOURCE = {
    group: ["**/services/**"],
    message: "The browser suite uses the system's public interfaces and published contracts, not its source.",
};
const banImports = (...patterns) => ({ "no-restricted-imports": ["error", { patterns }] });

// `page.goto()` and `page.mouse.move()` alike.
const PROTOCOL_CALL = {
    selector: [
        "CallExpression[callee.object.name=/^(page|request)$/]",
        "CallExpression[callee.object.object.name=/^(page|request)$/]",
    ].join(", "),
    message: "A spec holds no locator or protocol call; put it in a driver.",
};

export default defineConfig([
    { ignores: ["playwright-report/**", "test-results/**"] },

    ...eslintBase({
        tseslint,
        importX,
        stylistic,
        preferArrowFunctions,
        checkFile,
        tsconfigRootDir: import.meta.dirname,
        allowDefaultProject: ["*.config.mjs", "drivers/perf/*.mjs"],
        untypedFiles: ["*.config.mjs", "drivers/perf/*.mjs"],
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

    { files: ["fixtures.ts"], rules: banImports(SYSTEM_SOURCE) },
    {
        files: ["specs/**/*.ts"],
        rules: {
            ...banImports(SYSTEM_SOURCE),
            // Flat config replaces a rule's options, so the base's entry is listed again.
            "no-restricted-syntax": ["error", NIL_COMPARISON, PROTOCOL_CALL],
        },
    },
    {
        files: ["dsl/**/*.ts"],
        rules: banImports(SYSTEM_SOURCE, { group: ["**/specs/**"], message: "dsl/ does not import a spec." }),
    },
    {
        files: ["drivers/**/*.ts"],
        rules: banImports(SYSTEM_SOURCE, {
            group: ["**/specs/**", "**/dsl/**"],
            message: "A driver imports neither dsl/ nor a spec.",
        }),
    },
]);
