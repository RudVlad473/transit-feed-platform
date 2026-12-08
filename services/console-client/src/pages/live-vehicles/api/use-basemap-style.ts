import { isNil } from "es-toolkit";
import { type StyleSpecification } from "maplibre-gl";
import { use, useDeferredValue } from "react";

import { BASEMAP } from "../config/basemap";
import { fetchBasemapStyle } from "./fetch-basemap-style";

type BasemapStyle = StyleSpecification | string;

// One request per URL for the life of the page: `use` needs the same promise on every render.
const requests = new Map<string, Promise<BasemapStyle>>();

const getStyleRequest = (styleUrl: string): Promise<BasemapStyle> => {
    const held = requests.get(styleUrl);
    if (!isNil(held)) {
        return held;
    }
    const request = fetchBasemapStyle(styleUrl, BASEMAP.DROPPED_LAYER_TYPES).then((style) => style ?? styleUrl);
    requests.set(styleUrl, request);
    return request;
};

/**
 * The basemap style without its dropped layer types, or the URL if it cannot be read; null until then.
 *
 * No Suspense boundary is needed: the deferred value starts as null, and a background render that
 * suspends keeps what is on screen until the request answers.
 */
export const useBasemapStyle = (styleUrl: string): BasemapStyle | null => {
    const request = useDeferredValue(getStyleRequest(styleUrl), null);
    return isNil(request) ? null : use(request);
};
