import { type StyleSpecification } from "maplibre-gl";

/** The style without the layers whose type is in `droppedTypes`; every other part of the style is kept. */
export const removeStyleLayers = (style: StyleSpecification, droppedTypes: readonly string[]): StyleSpecification => ({
    ...style,
    layers: style.layers.filter((layer) => !droppedTypes.includes(layer.type)),
});
