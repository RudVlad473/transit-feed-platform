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
         * `vehicle` is the domain's own noun and has one consumer today, the live page. Phase 4
         * (History in the UI, a time cursor over the same vehicles) is the second, so the slice stays
         * an entity and is not merged into the page. Drop this entry if Phase 4 is descoped.
         */
        files: ["./src/entities/vehicle/**"],
        rules: { "fsd/insignificant-slice": "off" },
    },
]);
