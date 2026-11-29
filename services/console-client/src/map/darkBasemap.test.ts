// libertyStyle.fixture.json is a recording of one real response of
// https://tiles.openfreemap.org/styles/liberty, taken on 2026-11-28 (111 layers, 43,318 bytes). It is
// the input of these cases so that they run on the real shapes: the expression colours, the layers
// painted by sprite pattern and the labels without a halo. The count of 111 is the recording's, not
// a value from any spec, and the licence of the style file was not read.
import { describe, expect, it } from "vitest";
import recording from "./libertyStyle.fixture.json";
import { type BasemapStyle, darkenBasemapStyle, parseBasemapStyle } from "./darkBasemap";

// A fresh copy per case: the imported module is one shared object, so a darkening that mutated it
// would change the input of every later case and the no-mutation case could not see it.
function recordedStyle(): BasemapStyle {
  const result = parseBasemapStyle(structuredClone(recording) as unknown);
  if (!result.ok) {
    throw new Error(`the recorded style was rejected: ${result.reason}`);
  }
  return result.style;
}

/** The WCAG relative luminance of a "#rrggbb" string; any other form of colour throws. */
function luminance(colour: unknown): number {
  if (typeof colour !== "string" || !/^#[0-9a-f]{6}$/i.test(colour)) {
    throw new Error(`not a #rrggbb colour: ${JSON.stringify(colour)}`);
  }
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(colour.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function channelSpread(colour: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(colour.slice(start, start + 2), 16));
  return Math.max(...channels) - Math.min(...channels);
}

interface ColourPaint {
  readonly layerId: string;
  readonly property: string;
  readonly value: unknown;
}

/** Every paint property whose name ends in -color, across the layers. */
function colourPaints(style: BasemapStyle): readonly ColourPaint[] {
  return style.layers.flatMap((layer) =>
    Object.entries((layer as { paint?: Record<string, unknown> }).paint ?? {})
      .filter(([property]) => property.endsWith("-color"))
      .map(([property, value]) => ({ layerId: layer.id, property, value })),
  );
}

function paintOf(style: BasemapStyle, layerId: string): Record<string, unknown> {
  const layer = style.layers.find((candidate) => candidate.id === layerId);
  if (layer === undefined) {
    throw new Error(`no layer ${layerId}`);
  }
  return (layer as { paint?: Record<string, unknown> }).paint ?? {};
}

describe("parseBasemapStyle", () => {
  it.each([
    ["null", null],
    ["an empty array", []],
    ["a string", "a style"],
  ])("rejects a value that is not an object: %s", (_name, value) => {
    const result = parseBasemapStyle(value);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain("map style must be a JSON object");
  });

  it("rejects an object that has no layers array", () => {
    const result = parseBasemapStyle({ version: 8, layers: "none" });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain("map style has no layers array");
  });

  it("rejects an object whose layers array is empty", () => {
    const result = parseBasemapStyle({ version: 8, layers: [] });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain("map style has an empty layers array");
  });

  it("accepts the recorded liberty style", () => {
    const result = parseBasemapStyle(recording as unknown);

    expect(result.ok).toBe(true);
  });
});

describe("darkenBasemapStyle", () => {
  it("turns the background colour dark", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    expect(luminance(paintOf(dark, "background")["background-color"])).toBeLessThan(0.02);
  });

  it("leaves no fill, line, background or extrusion colour light", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    const shapes = colourPaints(dark).filter(
      ({ property }) => property !== "text-color" && property !== "text-halo-color",
    );
    expect(shapes.length).toBeGreaterThan(80);
    for (const { value } of shapes) {
      expect(luminance(value)).toBeLessThan(0.2);
    }
  });

  it("makes the text of every label light and its halo dark", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    const texts = colourPaints(dark).filter(({ property }) => property === "text-color");
    const halos = colourPaints(dark).filter(({ property }) => property === "text-halo-color");
    expect(texts.length).toBeGreaterThan(15);
    expect(halos.length).toBeGreaterThan(15);
    for (const { value } of texts) {
      expect(luminance(value)).toBeGreaterThan(0.3);
    }
    for (const { value } of halos) {
      expect(luminance(value)).toBeLessThan(0.05);
    }
  });

  it("draws buildings grey and lighter than the ground", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    const building = paintOf(dark, "building-3d")["fill-extrusion-color"];
    expect(channelSpread(building as string)).toBeLessThanOrEqual(24);
    expect(luminance(building)).toBeGreaterThan(
      luminance(paintOf(dark, "background")["background-color"]),
    );
  });

  it("dims the natural earth raster", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    const paint = paintOf(dark, "natural_earth");
    expect(paint["raster-brightness-max"] as number).toBeLessThanOrEqual(0.3);
    expect(paint["raster-saturation"]).toBe(-1);
  });

  it("keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers", () => {
    const style = recordedStyle();

    const dark = darkenBasemapStyle(style);

    expect(dark.sources["openmaptiles"]).toEqual({
      type: "vector",
      url: "https://tiles.openfreemap.org/backup_planet",
    });
    expect(dark.glyphs).toBe("https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf");
    expect(dark.sprite).toBe("https://tiles.openfreemap.org/sprites/ofm_f384/ofm");
    expect(dark.layers).toHaveLength(111);
    expect(dark.layers.map(({ id, type }) => [id, type])).toEqual(
      style.layers.map(({ id, type }) => [id, type]),
    );
    const building = dark.layers.find(({ id }) => id === "building-3d");
    expect(building).toMatchObject({ type: "fill-extrusion", minzoom: 14 });
    expect(paintOf(dark, "building-3d")["fill-extrusion-height"]).toEqual(["get", "render_height"]);
    expect(dark.layers.find(({ id }) => id === "natural_earth")).toMatchObject({ maxzoom: 7 });
  });

  it("does not change the style it is given", () => {
    const style = recordedStyle();
    const before = JSON.stringify(style);

    darkenBasemapStyle(style);

    expect(JSON.stringify(style)).toBe(before);
  });
});
