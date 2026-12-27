/*
 * The TypeScript + React preset (custom-ai-skills/docs/reference/language-presets/typescript/eslint.config.mjs),
 * adapted from Next.js to React and Feature-Sliced Design.
 *
 * The rules that apply to any TypeScript of the project come from @transit-feed/config/eslint.
 */
import { eslintBase, NIL_COMPARISON, TEST_TITLE_OPTIONS } from "@transit-feed/config/eslint";
import vitest from "@vitest/eslint-plugin";
import { defineConfig } from "eslint/config";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import youMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";
import tailwindcss from "eslint-plugin-tailwindcss";
import testingLibrary from "eslint-plugin-testing-library";
import zustandRules from "eslint-plugin-zustand-rules";

import pkg from "./package.json" with { type: "json" };

// A top-level statement that declares an `as const` object holding no function.
const CONST_OBJECT_STATEMENT =
    ":has(TSAsExpression[typeAnnotation.typeName.name='const'] > ObjectExpression):not(:has(:function))";

// A hex colour as a whole word of a string: "#fff", "1px solid #0e1014", "linear-gradient(#000, #fff)".
const HEX_COLOUR = String.raw`/(^|[\s(,])#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})($|[\s),;])/i`;

export default defineConfig([
    // The generated contract types are regenerated, never edited, and have their own gate.
    {
        ignores: [
            "dist/**",
            // Built by Storybook and Playwright (`test:visual`).
            "storybook-static/**",
            "test-results/**",
            "playwright-report/**",
            "src/shared/api/vehicle-position-event.d.ts",
            "src/shared/api/vehicle-backlog-event.d.ts",
            "src/shared/api/vehicle-halt-event.d.ts",
            "src/shared/api/server-time.d.ts",
        ],
    },

    ...eslintBase({
        tsconfigRootDir: import.meta.dirname,
        allowDefaultProject: ["*.config.mjs", "*.config.js", "scripts/*.mjs"],
        /*
         * steiger.config.ts too: steiger's own types do not resolve under the TypeScript 6 API that
         * typescript-eslint reads, so its typed rules report an error type, while tsc 7 checks the file.
         */
        untypedFiles: ["*.config.mjs", "*.config.js", "steiger.config.ts", "scripts/*.mjs"],
        sourceGlob: "src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
        folderGlob: "src/**/",
    }),

    // Storybook reads these files' default export.
    {
        name: "project/client/storybook-default-export",
        files: [".storybook/main.ts", ".storybook/preview.tsx"],
        rules: { "import-x/no-default-export": "off" },
    },

    // 2. React's recommended and hooks rules (the Next.js tier of the preset does not apply to Vite).
    // eslint-plugin-react 7.37.5 crashes on ESLint 10 when it probes the React version itself, so the
    // version is read from package.json.
    { ...react.configs.flat.recommended, files: ["src/**/*.{ts,tsx}"] },
    { ...react.configs.flat["jsx-runtime"], files: ["src/**/*.{ts,tsx}"] },
    { settings: { react: { version: pkg.dependencies.react.replace(/^\D+/, "") } } },
    { ...reactHooks.configs.flat.recommended, files: ["src/**/*.{ts,tsx}"] },

    {
        files: ["src/**/*.{ts,tsx}"],
        rules: {
            // 3. exhaustive-deps ships as a warning; it is an error here.
            "react-hooks/exhaustive-deps": "error",
            // 3b. A blank line between sibling JSX elements.
            "react/jsx-newline": ["error", { prevent: false }],
            "react/jsx-boolean-value": ["error", "always"],
            /*
             * 3d. One component per file, exported or not. The option that ignores stateless components
             * stays off: it exempts function components, and every component here is one.
             */
            "react/no-multi-comp": "error",
            "react/jsx-no-leaked-render": "error",
            "react/no-unstable-nested-components": "error",
            "react/no-array-index-key": "error",
            /*
             * 3f. One spelling for state pairs, handlers, tags and string props. Without
             * checkLocalVariables a function component's handlers are never checked.
             */
            "react/hook-use-state": "error",
            "react/jsx-handler-names": ["error", { checkLocalVariables: true }],
            "react/self-closing-comp": "error",
            "react/jsx-curly-brace-presence": "error",
            "react/button-has-type": "error",
        },
    },

    /*
     * 7. Tailwind: class order, no contradicting or unknown classes, no arbitrary value. The palette is
     * closed in src/app/styles.css, so a class outside it is reported as unknown.
     */
    {
        files: ["src/**/*.{ts,tsx}", ".storybook/*.tsx"],
        plugins: { tailwindcss },
        settings: {
            tailwindcss: {
                cssConfigPath: "./src/app/styles.css",
                // The calls whose strings are class lists, beside `className` itself.
                functions: ["clsx", "cva", "resolveClasses"],
            },
        },
        rules: {
            ...tailwindcss.configs.recommended.rules,
            "tailwindcss/no-arbitrary-value": "error",
            "tailwindcss/no-custom-classname": "error",
        },
    },

    /*
     * 7. Zustand's own practices: selectors, no state mutation, one store per module. The plugin declares
     * ESLint 8 and 9 as peers and runs here on ESLint 10; the bad-file check of the gate shows it fires.
     */
    ...zustandRules.configs["flat/recommended"].map((config) => ({ ...config, files: ["src/**/*.{ts,tsx}"] })),
    { ...vitest.configs.recommended, files: ["src/**/*.test.{ts,tsx}", "*.test.ts"] },
    {
        name: "project/client/test-titles",
        files: ["src/**/*.test.{ts,tsx}", "*.test.ts"],
        rules: { "vitest/valid-title": ["error", TEST_TITLE_OPTIONS] },
    },
    { ...testingLibrary.configs["flat/react"], files: ["src/**/*.test.{ts,tsx}"] },
    // 9. An effect that only derives state from props or state belongs in render.
    { ...youMightNotNeedAnEffect.configs.recommended, files: ["src/**/*.{ts,tsx}"] },

    /*
     * The restricted syntax of the client's source.
     *
     * Flat config replaces a rule's options, so another one for these files joins this list.
     *
     * One `as const` object per source file (X-05): each top-level statement declaring one after the
     * first is reported. Not seen: an object without `as const`, an `as const` array, an `as const` object
     * that holds a function, a re-export that gathers objects, and test files (a test may hold several
     * typed fixtures). `tests/browser` has its own config and is not checked.
     *
     * No hex colour in a string: the Tailwind rules read class lists only, so an inline style would pass.
     * Not seen: rgb(), hsl(), a colour's name and a number.
     */
    {
        files: ["src/**/*.{ts,tsx}"],
        ignores: ["src/**/*.test.{ts,tsx}", "src/shared/config/mode-colours.ts"],
        rules: {
            "no-restricted-syntax": [
                "error",
                NIL_COMPARISON,
                {
                    selector: `Program > ${CONST_OBJECT_STATEMENT} ~ ${CONST_OBJECT_STATEMENT}`,
                    message:
                        "This file already declares an `as const` object: move this one into its own kebab-case file named for it (X-05).",
                },
                {
                    selector: `Literal[value=${HEX_COLOUR}], TemplateElement[value.raw=${HEX_COLOUR}]`,
                    message:
                        "A colour is a token: add it to tokens/colour.json and use its class (DESIGN-SYSTEM-RULES.md).",
                },
            ],
        },
    },
]);
