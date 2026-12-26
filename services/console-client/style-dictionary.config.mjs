/*
 * Builds the design values of tokens/*.json: `pnpm run generate:tokens`. The built files are
 * committed, and scripts/checks/check_schema_regen.fish fails when they differ from their sources.
 */
export default {
    usesDtcg: true,
    source: ["tokens/colour.json"],
    hooks: {
        transforms: {
            /*
             * A token's path is its CSS variable as written: the built-in kebab case would fold the
             * double dash of Tailwind's `--text-<size>--line-height` into one.
             */
            "name/theme-variable": { type: "name", transform: (token) => token.path.join("-") },
        },
    },
    platforms: {
        css: {
            transforms: ["name/theme-variable"],
            buildPath: "src/app/",
            files: [{ destination: "tokens.css", format: "css/variables", options: { selector: "@theme" } }],
        },
    },
};
