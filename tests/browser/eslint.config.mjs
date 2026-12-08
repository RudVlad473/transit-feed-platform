/* Lints the browser specs with the Playwright plugin. The rest of the TypeScript preset (Prettier, arrow-only
 * functions) belongs to services/console-client and is not applied to this separate project. */
import { defineConfig } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import tseslint from "typescript-eslint";

const EQUALITY = "BinaryExpression[operator=/^[!=]==?$/]";
const NIL_COMPARISON = {
    selector: [
        `${EQUALITY} > Literal[raw='null']`,
        `${EQUALITY} > Identifier[name='undefined']`,
        `${EQUALITY}:has(> UnaryExpression[operator='typeof']) > Literal[value='undefined']`,
    ].join(", "),
    message: "Use isNil from es-toolkit, or !isNil, instead of comparing with null or undefined.",
};

export default defineConfig([
    { ignores: ["playwright-report/**", "test-results/**"] },
    ...tseslint.configs.recommended,
    { rules: { curly: ["error", "all"] } },
    { files: ["**/*.ts"], rules: { "no-restricted-syntax": ["error", NIL_COMPARISON] } },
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
