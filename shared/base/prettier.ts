/*
 * The Prettier options of the project's TypeScript packages (services/console-client and tests/browser). A
 * package extends this object in its own prettier.config.mjs and adds only what is its own. Prettier's
 * documentation names no way to extend a shared config from package.json or a string in .prettierrc, so the
 * package's JavaScript config imports this file and spreads it.
 *
 * The module imports no package at run time: it sits outside both packages, which each have their own
 * node_modules, and Prettier resolves a plugin from the package's own config. The `Config` import is a type
 * and Node strips it.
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
