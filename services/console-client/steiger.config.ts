import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

/*
 * The architecture gate: a cross-slice import, an import from a layer above, or a path around a
 * slice's public API fails it. Every rule of the plugin's recommended set is on, except one slice.
 */
export default defineConfig([
    ...fsd.configs.recommended,
    {
        /*
         * `vehicle` is the domain's own noun, so the slice stays an entity although only the live page uses it.
         * TODO: .planning/ROADMAP.md - drop this entry if Phase 4 (History in the UI), the second consumer, is descoped.
         */
        files: ["./src/entities/vehicle/**"],
        rules: { "fsd/insignificant-slice": "off" },
    },
]);
