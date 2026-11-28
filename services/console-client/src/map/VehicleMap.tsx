import { TripsLayer } from "@deck.gl/geo-layers";
import { ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay } from "@deck.gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect } from "react";
import { AttributionControl, Map as MapView, useControl } from "react-map-gl/maplibre";
import { FRAME_MS, STOPPED, TRAIL, VEHICLE } from "../constants";
import type { LiveStream } from "../stream/useVehicleStream";
import type { VehicleTrail } from "../stream/vehicleStore";
import type { BasemapStyle } from "./darkBasemap";
import { type DrawnVehicle, drawnVehicles } from "./drawnVehicles";
import { trailPlayhead } from "./trailPlayhead";
import { STYLE_STATUS, useBasemapStyle } from "./useBasemapStyle";

// MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
// build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
// MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
setWorkerUrl(workerUrl);

// Tilted, as in deck.gl's trips example, so the basemap's 3D buildings stand up and the trails read
// as paths on the ground. The zoom is the one at which the OpenFreeMap liberty style starts to draw
// those buildings (its building-3d layer has minzoom 14); a lower zoom shows a flat map. The check
// is the zoom comparison in tests/browser/cluster-smoke.spec.ts, which reads the zoom from the
// running map and compares it with the live style's minzoom; it runs by hand against the cluster.
const HELSINKI = { longitude: 24.9384, latitude: 60.1699, zoom: 14, pitch: 45, bearing: 0 };

/** The two layers at `nowMs`: the trails, then the dots of the table's vehicles. */
function frameLayers(live: LiveStream, nowMs: number) {
  return [
    new TripsLayer<VehicleTrail>({
      id: "trails",
      data: live.trails,
      getPath: (trail) => trail.path as [number, number][],
      getTimestamps: (trail) => trail.eventSeconds as number[],
      getColor: [...TRAIL.COLOUR],
      opacity: TRAIL.OPACITY,
      widthMinPixels: TRAIL.WIDTH_PIXELS,
      capRounded: true,
      jointRounded: true,
      trailLength: TRAIL.SECONDS,
      currentTime: trailPlayhead(live, nowMs),
    }),
    new ScatterplotLayer<DrawnVehicle>({
      id: "vehicles",
      data: drawnVehicles(live.vehicles, live.motion, nowMs),
      getPosition: (vehicle) => vehicle.position,
      getFillColor: (vehicle) => [...(vehicle.stopped ? STOPPED.COLOUR : VEHICLE.COLOUR)],
      stroked: true,
      getLineColor: [...STOPPED.RING_COLOUR],
      getLineWidth: (vehicle) => (vehicle.stopped ? STOPPED.RING_WIDTH_PIXELS : 0),
      lineWidthUnits: "pixels",
      radiusUnits: "pixels",
      getRadius: VEHICLE.RADIUS_PIXELS,
    }),
  ];
}

// The dots are recomputed every FRAME_MS from the live motion map; the trails and the table change
// once a second, when the snapshot changes and this effect restarts. setProps is called directly,
// not through React state: no render per frame, and the interleaved overlay repaints the map through
// its own _customRender. The layer groups are only re-resolved when the layer ids change.
function DeckOverlay({ live }: { readonly live: LiveStream }) {
  const overlay = useControl<MapLibreOverlay>(
    () => new MapLibreOverlay({ interleaved: true, layers: [] }),
  );
  useEffect(() => {
    overlay.setProps({ layers: frameLayers(live, Date.now()) });
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      if (time - last >= FRAME_MS) {
        last = time;
        overlay.setProps({ layers: frameLayers(live, Date.now()) });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [overlay, live]);
  return null;
}

export function VehicleMap({
  styleUrl,
  live,
}: {
  readonly styleUrl: string;
  readonly live: LiveStream;
}) {
  const style = useBasemapStyle(styleUrl);
  if (style.status === STYLE_STATUS.LOADING) {
    return <p>Loading the map style</p>;
  }
  if (style.status === STYLE_STATUS.FAILED) {
    return (
      <p role="alert">
        The map is unavailable: {style.reason}. The table below still lists the vehicles.
      </p>
    );
  }
  return <DarkMap style={style.style} live={live} />;
}

function DarkMap({ style, live }: { readonly style: BasemapStyle; readonly live: LiveStream }) {
  return (
    <MapView
      initialViewState={HELSINKI}
      mapStyle={style}
      attributionControl={false}
      style={{ width: "100%", height: "100%" }}
    >
      {/* The expanded text is the OpenFreeMap terms of use (ADR 0011): never behind a button. */}
      <AttributionControl compact={false} />
      <DeckOverlay live={live} />
    </MapView>
  );
}
