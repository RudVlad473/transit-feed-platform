/*
 * The ESLint rules that apply to any TypeScript of this project (services/console-client and tests/browser).
 * A package calls `eslintBase` in its own eslint.config.mjs, spreads the result and adds only what is its own
 * (todo: .planning/todos/pending/2026-12-06-stratify-the-browser-tests.md, second part).
 *
 * The module imports no package at run time: it sits outside both packages, which each have their own
 * node_modules, so an import here would resolve from neither. The caller imports the plugins and hands the
 * modules in; the `import type` lines are erased by Node.
 */
import type { ESLint, Linter } from "eslint";
import type tseslint from "typescript-eslint";

const EQUALITY = "BinaryExpression[operator=/^[!=]==?$/]";

/*
 * Exported on its own: flat config replaces a rule's options, so a package that restricts more syntax for
 * the same files lists this entry in its own `no-restricted-syntax` rule.
 */
export const NIL_COMPARISON = {
    selector: [
        `${EQUALITY} > Literal[raw='null']`,
        `${EQUALITY} > Identifier[name='undefined']`,
        `${EQUALITY}:has(> UnaryExpression[operator='typeof']) > Literal[value='undefined']`,
    ].join(", "),
    message: "Use isNil from es-toolkit, or !isNil, instead of comparing with null or undefined.",
};

/*
 * The part of the test title convention a lint can hold (docs/engineering-practices/CONSTITUTION.md, Test case
 * name): a title is a plain sentence naming the behaviour and then the outcome, so it does not open with
 * "should". `vitest/valid-title` and `playwright/valid-title` take the same option, and both already fail an
 * empty title. `disallowedWords` is not used: it matches a whole word anywhere in the title.
 */
export const TEST_TITLE_OPTIONS = {
    mustNotMatch: [
        "^[Ss]hould\\b",
        'A test title names the behaviour and then the outcome; it does not open with "should".',
    ] as [string, string],
};

/*
 * `allowDefaultProject` lists the files the project service lints without a tsconfig, `untypedFiles` the files
 * that get no type-aware rule (tooling scripts, where a synthetic default project only adds noise).
 * `sourceGlob` and `folderGlob` name the files and folders held to kebab-case.
 */
export type EslintBaseOptions = {
    tseslint: typeof tseslint;
    importX: ESLint.Plugin;
    stylistic: ESLint.Plugin;
    preferArrowFunctions: ESLint.Plugin;
    checkFile: ESLint.Plugin;
    tsconfigRootDir: string;
    allowDefaultProject: string[];
    untypedFiles: string[];
    sourceGlob: string;
    folderGlob: string;
};

/*
 * typescript-eslint's config arrays are typed with elements that TypeScript treats as `any`, and spreading one
 * into a literal turns the whole literal into `any[]`, which hides every other element from the type check.
 * Naming the tiers as `Linter.Config[]` first keeps the literal in `eslintBase` checked.
 */
const typeCheckedTiers = (module: typeof tseslint): Linter.Config[] => [
    ...module.configs.strictTypeChecked,
    ...module.configs.stylisticTypeChecked,
];

export const eslintBase = ({
    tseslint: tseslintModule,
    importX,
    stylistic,
    preferArrowFunctions,
    checkFile,
    tsconfigRootDir,
    allowDefaultProject,
    untypedFiles,
    sourceGlob,
    folderGlob,
}: EslintBaseOptions): Linter.Config[] => [
    // 1. Type-aware strict and stylistic tiers; projectService supplies real type information.
    ...typeCheckedTiers(tseslintModule),
    {
        name: "project/base/project-service",
        languageOptions: {
            parserOptions: {
                projectService: { allowDefaultProject },
                tsconfigRootDir,
            },
        },
    },
    // Tooling scripts get only a synthetic default project, so type-aware rules add noise there.
    { ...tseslintModule.configs.disableTypeChecked, name: "project/base/untyped-files", files: untypedFiles },

    {
        name: "project/base/general-rules",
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

    // 5-6. Import order, no cycles, no default exports. `@/` is this project's alias for a package's src/.
    {
        name: "project/base/imports",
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
    {
        name: "project/base/config-files-default-export",
        files: ["*.config.{ts,mjs,js}"],
        rules: { "import-x/no-default-export": "off" },
    },

    // 8b. One block comment over stacked `//` lines; a single `//` line is untouched.
    {
        name: "project/base/comment-style",
        plugins: { "@stylistic": stylistic },
        rules: { "@stylistic/multiline-comment-style": ["error", "starred-block"] },
    },

    // 8c. Every function is a `const` arrow function, never a `function` declaration or expression.
    {
        name: "project/base/arrow-functions",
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
     * 10c. kebab-case file and folder names. A middle extension such as `.test` is ignored. `@x` is
     * Feature-Sliced Design's cross-reference folder of an entity.
     */
    {
        name: "project/base/kebab-case-names",
        files: [sourceGlob],
        plugins: { "check-file": checkFile },
        rules: {
            "check-file/filename-naming-convention": [
                "error",
                { [sourceGlob]: "KEBAB_CASE" },
                { ignoreMiddleExtensions: true },
            ],
            "check-file/folder-naming-convention": ["error", { [folderGlob]: "KEBAB_CASE" }, { ignoreWords: ["@x"] }],
        },
    },

    {
        name: "project/base/nil-comparison",
        files: ["**/*.{ts,tsx}"],
        rules: { "no-restricted-syntax": ["error", NIL_COMPARISON] },
    },
];
