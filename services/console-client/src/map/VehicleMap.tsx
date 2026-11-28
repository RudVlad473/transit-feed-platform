import { TripsLayer } from "@deck.gl/geo-layers";
import { ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay, type MapLibreOverlayProps } from "@deck.gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useMemo, useState } from "react";
import { AttributionControl, Map as MapView, useControl } from "react-map-gl/maplibre";
import type { LiveSnapshot } from "../stream/useVehicleStream";
import { TRAIL_SECONDS, type VehicleTrail } from "../stream/vehicleStore";
import { trailPlayhead } from "./trailPlayhead";

// MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
// build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
// MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
setWorkerUrl(workerUrl);

// Tilted, as in deck.gl's trips example, so the basemap's 3D buildings stand up and the trails read
// as paths on the ground. The zoom is the one at which the OpenFreeMap liberty style starts to draw
// those buildings (its building-3d layer has minzoom 14); a lower zoom shows a flat map. A check
// reads this literal from the source and compares it with the live style, so keep it a number.
const HELSINKI = { longitude: 24.9384, latitude: 60.1699, zoom: 14, pitch: 45, bearing: 0 };
const VEHICLE_COLOUR: [number, number, number] = [0, 90, 170];
const VEHICLE_RADIUS_PIXELS = 6;
// The trips example draws its trails 2 px wide at opacity 0.3, which is faint against this busy
// basemap with its 3D buildings (seen in a screenshot at zoom 14), so the trails are wider and denser.
const TRAIL_WIDTH_PIXELS = 3;
const TRAIL_OPACITY = 0.6;
// Redraw the playhead about 30 times a second; the trails fade smoothly and the page stays light.
const FRAME_MS = 33;

function DeckOverlay(props: MapLibreOverlayProps) {
  const overlay = useControl<MapLibreOverlay>(() => new MapLibreOverlay(props));
  overlay.setProps(props);
  return null;
}

/** The wall-clock time in ms, refreshed every animation frame at most every FRAME_MS. */
function useAnimationClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      if (time - last >= FRAME_MS) {
        last = time;
        setNow(Date.now());
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return now;
}

export function VehicleMap({
  styleUrl,
  live,
}: {
  readonly styleUrl: string;
  readonly live: LiveSnapshot;
}) {
  const now = useAnimationClock();
  const currentTime = trailPlayhead(live, now);
  const { vehicles, trails } = live;

  const layers = useMemo(
    () => [
      new TripsLayer<VehicleTrail>({
        id: "trails",
        data: trails,
        getPath: (trail) => trail.path as [number, number][],
        getTimestamps: (trail) => trail.timestamps as number[],
        getColor: VEHICLE_COLOUR,
        opacity: TRAIL_OPACITY,
        widthMinPixels: TRAIL_WIDTH_PIXELS,
        capRounded: true,
        jointRounded: true,
        trailLength: TRAIL_SECONDS,
        currentTime,
      }),
      new ScatterplotLayer({
        id: "vehicles",
        data: vehicles,
        getPosition: (vehicle) => [vehicle.longitude, vehicle.latitude],
        getFillColor: VEHICLE_COLOUR,
        radiusUnits: "pixels",
        getRadius: VEHICLE_RADIUS_PIXELS,
      }),
    ],
    [vehicles, trails, currentTime],
  );

  return (
    <MapView
      initialViewState={HELSINKI}
      mapStyle={styleUrl}
      attributionControl={false}
      style={{ width: "100%", height: "100%" }}
    >
      {/* The expanded text is the OpenFreeMap terms of use (ADR 0011): never behind a button. */}
      <AttributionControl compact={false} />
      <DeckOverlay interleaved layers={layers} />
    </MapView>
  );
}
