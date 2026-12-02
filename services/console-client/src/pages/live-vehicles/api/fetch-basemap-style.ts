import { type StyleSpecification } from "maplibre-gl";

import { removeStyleLayers } from "../lib/remove-style-layers";

/**
 * The basemap style at `styleUrl` with the layers of the dropped types removed, or null when it cannot be
 * fetched or is not a style; the caller then hands MapLibre the URL, so the map still draws, in full.
 */
export const fetchBasemapStyle = async (
    styleUrl: string,
    droppedTypes: readonly string[],
): Promise<StyleSpecification | null> => {
    try {
        const response = await fetch(styleUrl);
        if (!response.ok) {
            return null;
        }
        const style = (await response.json()) as StyleSpecification;
        return Array.isArray(style.layers) ? removeStyleLayers(style, droppedTypes) : null;
    } catch {
        return null;
    }
};
