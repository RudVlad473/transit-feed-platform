/*
 * The Prettier options of the project's TypeScript packages (services/console-client and tests/browser),
 * exported as `@transit-feed/config/prettier`. A package with nothing of its own names that export in the
 * `prettier` key of its package.json; one that adds options imports it in its prettier.config.mjs and spreads
 * it, since the key takes no overrides.
 */
import type { Config } from "prettier";

const base: Config = {
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 120,
    tabWidth: 4,
};

export default base;
