/*
 * The TypeScript + React preset (custom-ai-skills/docs/reference/language-presets/typescript/eslint.config.mjs),
 * with the Next.js parts replaced by React's own rules, the app folder treated as Feature-Sliced Design's layer
 * (a plain kebab-case folder), the Tailwind rules added, and the generated contract type left out.
 */
import stylistic from "@stylistic/eslint-plugin";
import vitest from "@vitest/eslint-plugin";
import { defineConfig } from "eslint/config";
import checkFile from "eslint-plugin-check-file";
import importX from "eslint-plugin-import-x";
import preferArrowFunctions from "eslint-plugin-prefer-arrow-functions";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import youMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";
import tailwindcss from "eslint-plugin-tailwindcss";
import testingLibrary from "eslint-plugin-testing-library";
import zustandRules from "eslint-plugin-zustand-rules";
import tseslint from "typescript-eslint";

import pkg from "./package.json" with { type: "json" };

// A top-level statement that declares an `as const` object holding no function.
const CONST_OBJECT_STATEMENT =
    ":has(TSAsExpression[typeAnnotation.typeName.name='const'] > ObjectExpression):not(:has(:function))";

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
    // The generated contract types are regenerated, never edited, and have their own gate.
    {
        ignores: [
            "dist/**",
            "src/shared/api/vehicle-position-event.d.ts",
            "src/shared/api/vehicle-backlog-event.d.ts",
            "src/shared/api/vehicle-halt-event.d.ts",
            "src/shared/api/server-time.d.ts",
        ],
    },

    // 1. Type-aware strict and stylistic tiers; projectService supplies real type information.
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: ["*.config.mjs", "*.config.js", "scripts/*.mjs"],
                },
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },
    // Tooling scripts get only a synthetic default project, so type-aware rules add noise there.
    {
        /*
         * steiger.config.ts too: steiger's own types do not resolve under the TypeScript 6 API that
         * typescript-eslint reads, so its typed rules report an error type, while tsc 7 checks the file.
         */
        files: ["*.config.mjs", "*.config.js", "steiger.config.ts", "scripts/*.mjs"],
        ...tseslint.configs.disableTypeChecked,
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
    {
        rules: {
            // 4. Unused variables, arguments and caught errors fail; a leading underscore opts out.
            "@typescript-eslint/no-unused-vars": [
                "error",
                { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
            ],
            // 4b. `type` over `interface`; stylisticTypeChecked defaults to the opposite.
            "@typescript-eslint/consistent-type-definitions": ["error", "type"],
            curly: ["error", "all"],
        },
    },

    // 5-6. Import order, no cycles, no default exports. `@/` is this project's alias for src/.
    {
        plugins: { "import-x": importX },
        settings: {
            "import-x/resolver": { typescript: true },
            // Without this import-x cannot parse a .tsx dependency and reports a real cycle as clean.
            "import-x/parsers": { "@typescript-eslint/parser": [".ts", ".tsx", ".cts", ".mts"] },
            "import-x/internal-regex": "^@/",
        },
        rules: {
            "import-x/order": [
                "error",
                {
                    groups: ["builtin", "external", "internal", ["parent", "sibling", "index"]],
                    "newlines-between": "always",
                    alphabetize: { order: "asc" },
                },
            ],
            "import-x/no-default-export": "error",
            "import-x/no-cycle": ["error", { maxDepth: Infinity, ignoreExternal: true }],
        },
    },
    { files: ["*.config.{ts,mjs,js}"], rules: { "import-x/no-default-export": "off" } },

    /*
     * 7. Tailwind: class order, no contradicting or unknown classes, no arbitrary value. The palette is
     * closed in src/app/styles.css, so a class outside it is reported as unknown.
     */
    {
        files: ["src/**/*.{ts,tsx}"],
        plugins: { tailwindcss },
        settings: { tailwindcss: { cssConfigPath: "./src/app/styles.css" } },
        rules: {
            ...tailwindcss.configs.recommended.rules,
            "tailwindcss/no-arbitrary-value": "error",
            "tailwindcss/no-custom-classname": "error",
        },
    },

    // 8b. One block comment over stacked `//` lines; a single `//` line is untouched.
    {
        plugins: { "@stylistic": stylistic },
        rules: { "@stylistic/multiline-comment-style": ["error", "starred-block"] },
    },

    // 8c. Every function is a `const` arrow function, never a `function` declaration or expression.
    {
        plugins: { "prefer-arrow-functions": preferArrowFunctions },
        rules: {
            "prefer-arrow-functions/prefer-arrow-functions": [
                "error",
                {
                    allowedNames: [],
                    allowNamedFunctions: false,
                    allowObjectProperties: true,
                    classPropertiesAllowed: false,
                    disallowPrototype: false,
                    returnStyle: "unchanged",
                    singleReturnOnly: false,
                },
            ],
            "func-style": ["error", "expression"],
        },
    },

    /*
     * 7. Zustand's own practices: selectors, no state mutation, one store per module. The plugin declares
     * ESLint 8 and 9 as peers and runs here on ESLint 10; the bad-file check of the gate shows it fires.
     */
    ...zustandRules.configs["flat/recommended"].map((config) => ({ ...config, files: ["src/**/*.{ts,tsx}"] })),
    { ...vitest.configs.recommended, files: ["src/**/*.test.{ts,tsx}"] },
    { ...testingLibrary.configs["flat/react"], files: ["src/**/*.test.{ts,tsx}"] },
    // 9. An effect that only derives state from props or state belongs in render.
    { ...youMightNotNeedAnEffect.configs.recommended, files: ["src/**/*.{ts,tsx}"] },
    /*
     * 10c. kebab-case file and folder names. A middle extension such as `.test` is ignored. `@x` is
     * Feature-Sliced Design's cross-reference folder of an entity.
     */
    {
        files: ["src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
        plugins: { "check-file": checkFile },
        rules: {
            "check-file/filename-naming-convention": [
                "error",
                { "src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}": "KEBAB_CASE" },
                { ignoreMiddleExtensions: true },
            ],
            "check-file/folder-naming-convention": ["error", { "src/**/": "KEBAB_CASE" }, { ignoreWords: ["@x"] }],
        },
    },

    { files: ["**/*.{ts,tsx}"], rules: { "no-restricted-syntax": ["error", NIL_COMPARISON] } },

    /*
     * 11. One `as const` object per source file (X-05): each top-level statement declaring one after the
     * first is reported. Not seen: an object without `as const`, an `as const` array, an `as const` object
     * that holds a function, a re-export that gathers objects, and test files (a test may hold several
     * typed fixtures). `tests/browser` has its own config and is not checked. Flat config replaces a
     * rule's options, so another restricted syntax for these files joins this list.
     */
    {
        files: ["src/**/*.{ts,tsx}"],
        ignores: ["src/**/*.test.{ts,tsx}"],
        rules: {
            "no-restricted-syntax": [
                "error",
                NIL_COMPARISON,
                {
                    selector: `Program > ${CONST_OBJECT_STATEMENT} ~ ${CONST_OBJECT_STATEMENT}`,
                    message:
                        "This file already declares an `as const` object: move this one into its own kebab-case file named for it (X-05).",
                },
            ],
        },
    },
]);
