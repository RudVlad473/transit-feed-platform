import type { Map as MapView } from "maplibre-gl";
import { BASEMAP } from "../constants";

// The style type is derived from what maplibre-gl exports: its declaration file imports the
// style-spec type from a package this project does not depend on directly, and it is not
// re-exported by name.
export type BasemapStyle = ReturnType<MapView["getStyle"]>;
type BasemapLayer = BasemapStyle["layers"][number];

export type BasemapStyleResult =
  | { readonly ok: true; readonly style: BasemapStyle }
  | { readonly ok: false; readonly reason: string };

/** Accepts a JSON value as a style when it is an object whose `layers` is a non-empty array. */
export function parseBasemapStyle(value: unknown): BasemapStyleResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, reason: "map style must be a JSON object" };
  }
  const layers = (value as Record<string, unknown>)["layers"];
  if (!Array.isArray(layers)) {
    return { ok: false, reason: "map style has no layers array" };
  }
  if (layers.length === 0) {
    return { ok: false, reason: "map style has an empty layers array" };
  }
  // The one cast of the value: the shape below `layers` is the style's own and MapLibre validates it.
  return { ok: true, style: value as BasemapStyle };
}

interface ColourRule {
  readonly matches: (layerId: string, property: string) => boolean;
  readonly colour: string;
}

// The first matching rule wins. The id rules fit the liberty style; any other style still goes dark
// through the property rules and the last rule, so a layer added later does not stay light.
const COLOUR_RULES: readonly ColourRule[] = [
  { matches: (_id, property) => property === "text-halo-color", colour: BASEMAP.TEXT_HALO },
  { matches: (_id, property) => property === "text-color", colour: BASEMAP.TEXT },
  { matches: (_id, property) => property === "fill-extrusion-color", colour: BASEMAP.BUILDING },
  { matches: (id) => id.startsWith("building"), colour: BASEMAP.BUILDING },
  { matches: (id) => id.startsWith("water"), colour: BASEMAP.WATER },
  { matches: (id) => id.includes("casing"), colour: BASEMAP.ROAD_CASING },
  { matches: (id) => id.startsWith("park") || id.startsWith("landcover"), colour: BASEMAP.GREEN },
  { matches: (_id, property) => property === "background-color", colour: BASEMAP.GROUND },
  {
    matches: (id) =>
      (id.startsWith("road") || id.startsWith("bridge") || id.startsWith("tunnel")) &&
      !id.includes("rail"),
    colour: BASEMAP.ROAD,
  },
  { matches: (_id, property) => property === "line-color", colour: BASEMAP.LINE },
  { matches: () => true, colour: BASEMAP.LAND },
];

function darkColour(layerId: string, property: string): string {
  const rule = COLOUR_RULES.find((candidate) => candidate.matches(layerId, property));
  return rule?.colour ?? BASEMAP.LAND;
}

// The one cast of a layer: a spread of a member of the layer union with a new paint is a layer of
// the same type, which the union's own types cannot say.
function withPaint(layer: BasemapLayer, paint: Record<string, unknown>): BasemapLayer {
  return { ...layer, paint } as BasemapLayer;
}

function darkenLayer(layer: BasemapLayer): BasemapLayer {
  const held = (layer as { paint?: Record<string, unknown> }).paint;
  if (held === undefined && layer.type !== "raster") {
    return layer;
  }
  const paint: Record<string, unknown> = { ...held };
  if (layer.type === "raster") {
    return withPaint(layer, {
      ...paint,
      "raster-brightness-max": BASEMAP.RASTER_BRIGHTNESS_MAX,
      "raster-saturation": BASEMAP.RASTER_SATURATION,
    });
  }
  const darkened: Record<string, unknown> = { ...paint };
  for (const property of Object.keys(paint)) {
    if (property.endsWith("-color")) {
      darkened[property] = darkColour(layer.id, property);
    }
  }
  return withPaint(layer, darkened);
}

/**
 * The style with every paint colour replaced by one from BASEMAP. Sources, glyphs, sprite, and the
 * id, type and zoom limits of every layer are carried over, so the attribution that the source's
 * TileJSON carries (ADR 0011) and the zoom at which the 3D buildings start are unchanged. Paint
 * properties that are not colours, such as widths, opacities and sprite patterns, are untouched.
 * Neither the style nor its layers are mutated.
 */
export function darkenBasemapStyle(style: BasemapStyle): BasemapStyle {
  return { ...style, layers: style.layers.map(darkenLayer) };
}
