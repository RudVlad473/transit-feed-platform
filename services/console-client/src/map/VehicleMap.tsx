import { TripsLayer } from "@deck.gl/geo-layers";
import { ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay, type MapLibreOverlayProps } from "@deck.gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useMemo, useState } from "react";
import { AttributionControl, Map as MapView, useControl } from "react-map-gl/maplibre";
import { FRAME_MS, TRAIL, VEHICLE } from "../constants";
import type { LiveSnapshot } from "../stream/useVehicleStream";
import type { VehicleTrail } from "../stream/vehicleStore";
import type { BasemapStyle } from "./darkBasemap";
import { trailPlayhead } from "./trailPlayhead";
import { useBasemapStyle } from "./useBasemapStyle";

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
  const style = useBasemapStyle(styleUrl);
  if (style.status === "loading") {
    return <p>Loading the map style</p>;
  }
  if (style.status === "failed") {
    return (
      <p role="alert">
        The map is unavailable: {style.reason}. The table below still lists the vehicles.
      </p>
    );
  }
  return <DarkMap style={style.style} live={live} />;
}

function DarkMap({ style, live }: { readonly style: BasemapStyle; readonly live: LiveSnapshot }) {
  const now = useAnimationClock();
  const currentTime = trailPlayhead(live, now);
  const { vehicles, trails } = live;

  const layers = useMemo(
    () => [
      new TripsLayer<VehicleTrail>({
        id: "trails",
        data: trails,
        getPath: (trail) => trail.path as [number, number][],
        getTimestamps: (trail) => trail.eventSeconds as number[],
        getColor: [...TRAIL.COLOUR],
        opacity: TRAIL.OPACITY,
        widthMinPixels: TRAIL.WIDTH_PIXELS,
        capRounded: true,
        jointRounded: true,
        trailLength: TRAIL.SECONDS,
        currentTime,
      }),
      new ScatterplotLayer({
        id: "vehicles",
        data: vehicles,
        getPosition: (vehicle) => [vehicle.longitude, vehicle.latitude],
        getFillColor: [...VEHICLE.COLOUR],
        radiusUnits: "pixels",
        getRadius: VEHICLE.RADIUS_PIXELS,
      }),
    ],
    [vehicles, trails, currentTime],
  );

  return (
    <MapView
      initialViewState={HELSINKI}
      mapStyle={style}
      attributionControl={false}
      style={{ width: "100%", height: "100%" }}
    >
      {/* The expanded text is the OpenFreeMap terms of use (ADR 0011): never behind a button. */}
      <AttributionControl compact={false} />
      <DeckOverlay interleaved layers={layers} />
    </MapView>
  );
}
