/*
 * Builds the design values of tokens/*.json: `pnpm run generate:tokens`. The built files are
 * committed, and scripts/checks/check_schema_regen.fish fails when they differ from their sources.
 */

/** Deck.gl takes a colour as numbers. */
const toRgb = (hex) => {
    const match = /^#([\dA-F]{2})([\dA-F]{2})([\dA-F]{2})$/iu.exec(hex);
    if (!match) {
        throw new Error(`a mode colour is six hex digits, not ${hex}`);
    }
    return match.slice(1).map((pair) => Number.parseInt(pair, 16));
};

const formatModeColours = ({ dictionary }) =>
    [
        "// Do not edit directly, this file was auto-generated from tokens/colour.json.",
        "export const MODE_COLOURS = {",
        ...dictionary.allTokens.map(
            (token) => `    ${token.path[1].replace("mode-", "")}: [${toRgb(token.$value).join(", ")}],`,
        ),
        "} as const;",
        "",
    ].join("\n");

export default {
    usesDtcg: true,
    // Listed, not globbed: the built files keep this order on every machine.
    source: ["tokens/colour.json", "tokens/typography.json", "tokens/shape.json", "tokens/motion.json"],
    hooks: {
        transforms: {
            /*
             * A token's path is its CSS variable as written: the built-in kebab case would fold the
             * double dash of Tailwind's `--text-<size>--line-height` into one.
             */
            "name/theme-variable": { type: "name", transform: (token) => token.path.join("-") },
        },
        formats: { "typescript/mode-colours": formatModeColours },
    },
    platforms: {
        css: {
            transforms: ["name/theme-variable"],
            buildPath: "src/app/",
            files: [{ destination: "tokens.css", format: "css/variables", options: { selector: "@theme" } }],
        },
        modes: {
            transforms: ["name/theme-variable"],
            buildPath: "src/shared/config/",
            files: [
                {
                    destination: "mode-colours.ts",
                    format: "typescript/mode-colours",
                    filter: (token) => token.path[1]?.startsWith("mode-") === true,
                },
            ],
        },
    },
};
