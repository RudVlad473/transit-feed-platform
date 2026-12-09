/* The Prettier options of the project's TypeScript packages (services/console-client and tests/browser). A package
 * extends this object in its own prettier.config.mjs and adds only what is its own. The module imports no package:
 * it sits outside both packages, which each have their own node_modules, and Prettier resolves a plugin from the
 * package's own config. */
export default {
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 120,
    tabWidth: 4,
};
