import { type StyleSpecification } from "maplibre-gl";

export const removeStyleLayers = (style: StyleSpecification, droppedTypes: readonly string[]): StyleSpecification => ({
    ...style,
    layers: style.layers.filter((layer) => !droppedTypes.includes(layer.type)),
});
