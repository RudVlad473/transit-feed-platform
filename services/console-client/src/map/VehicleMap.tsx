import type { Color } from "@deck.gl/core";
import { MVTLayer, TripsLayer } from "@deck.gl/geo-layers";
import DeckGL from "@deck.gl/react";
import { MVTLoader } from "@loaders.gl/mvt";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useState } from "react";
import { Map as MapView } from "react-map-gl/maplibre";
import { BUILDINGS, TRAIL, VIEW } from "../constants";
import type { LiveStream } from "../stream/useVehicleStream";
import type { VehicleTrail } from "../stream/vehicleStore";
import { trailColour } from "./trailColour";
import { trailPlayhead } from "./trailPlayhead";

// MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
// build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
// MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
setWorkerUrl(workerUrl);

// Everything that must keep its identity between renders is a module-level constant, so a render
// does not reload tiles: deck.gl compares these by reference.
const BUILDING_LOADERS = [MVTLoader];
const BUILDING_LOAD_OPTIONS = {
  // MVTLayer's default loader asks a CDN for its worker script, which the page's
  // Content-Security-Policy refuses; this keeps the parse on the main thread.
  core: { worker: false },
  // Only the building layer of a tile is read; the rest of the tile is not parsed.
  mvt: { layers: ["building"] },
};
const BUILDING_FILL = [...BUILDINGS.FILL_COLOUR] as [number, number, number];
const BUILDING_MATERIAL = {
  ...BUILDINGS.MATERIAL,
  specularColor: [...BUILDINGS.MATERIAL.specularColor] as [number, number, number],
};
// The example sets shadowEnabled: false on its trails. deck.gl 9.4.2 reads that prop in its shadow
// pass but does not declare it in TripsLayer's props, so a literal would not type-check; spreading
// this object keeps the example's value without a cast.
const NO_SHADOW = { shadowEnabled: false };

/** A trail's colour by the mode of its vehicle; a module-level function so its identity is stable between renders. */
function colourOfTrail(trail: VehicleTrail): Color {
  return trailColour(trail.mode);
}

/** A building's height in metres, from OpenFreeMap's render_height field (Number) of its tile. */
function buildingHeight(feature: { readonly properties: { readonly render_height: number } }): number {
  return feature.properties.render_height;
}

/** The layers at the playhead `time`: the trails, then the buildings, as in deck.gl's trips example. */
function frameLayers(live: LiveStream, time: number) {
  return [
    new TripsLayer<VehicleTrail>({
      id: "trails",
      data: live.trails,
      getPath: (trail) => trail.path as [number, number][],
      getTimestamps: (trail) => trail.eventSeconds as number[],
      getColor: colourOfTrail,
      opacity: TRAIL.OPACITY,
      widthMinPixels: TRAIL.WIDTH_PIXELS,
      capRounded: true,
      jointRounded: true,
      trailLength: TRAIL.SECONDS,
      currentTime: time,
      ...NO_SHADOW,
    }),
    new MVTLayer({
      id: "buildings",
      data: BUILDINGS.TILEJSON_URL,
      minZoom: BUILDINGS.MIN_ZOOM,
      zoomOffset: BUILDINGS.ZOOM_OFFSET,
      loaders: BUILDING_LOADERS,
      loadOptions: BUILDING_LOAD_OPTIONS,
      extruded: true,
      wireframe: false,
      opacity: BUILDINGS.OPACITY,
      getFillColor: BUILDING_FILL,
      material: BUILDING_MATERIAL,
      getElevation: buildingHeight,
    }),
  ];
}

export function VehicleMap({
  styleUrl,
  live,
}: {
  readonly styleUrl: string;
  readonly live: LiveStream;
}) {
  // The playhead is React state set once per animation frame, as the example sets its own time;
  // deck.gl diffs the layers' props, so unchanged data is not uploaded again.
  const [time, setTime] = useState(() => trailPlayhead(live, Date.now()));
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      setTime(trailPlayhead(live, Date.now()));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live]);

  return (
    <>
      <DeckGL layers={frameLayers(live, time)} initialViewState={VIEW} controller={true}>
        <MapView reuseMaps mapStyle={styleUrl} attributionControl={false} />
      </DeckGL>
      <Attribution />
    </>
  );
}

// DeckGL forces its Map child under the deck.gl canvas (z-index -1), so MapLibre's own attribution
// control would be drawn but covered: its links could not be clicked. This is the same text and
// links, expanded and never behind a button, in an element above the canvas. It is the terms of use
// of OpenFreeMap's tiles (ADR 0011); a change of provider is a change of this text as well.
function Attribution() {
  return (
    <p className="map-attribution">
      <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
        OpenFreeMap
      </a>{" "}
      <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
        © OpenMapTiles
      </a>{" "}
      Data from{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        OpenStreetMap
      </a>
    </p>
  );
}
