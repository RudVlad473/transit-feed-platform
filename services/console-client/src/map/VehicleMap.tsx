import { ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay, type MapLibreOverlayProps } from "@deck.gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { useMemo } from "react";
import { AttributionControl, Map as MapView, useControl } from "react-map-gl/maplibre";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";

const HELSINKI = { longitude: 24.9384, latitude: 60.1699, zoom: 11 };
const VEHICLE_COLOUR: [number, number, number] = [0, 90, 170];
const VEHICLE_RADIUS_PIXELS = 6;

function DeckOverlay(props: MapLibreOverlayProps) {
  const overlay = useControl<MapLibreOverlay>(() => new MapLibreOverlay(props));
  overlay.setProps(props);
  return null;
}

export function VehicleMap({
  styleUrl,
  vehicles,
}: {
  readonly styleUrl: string;
  readonly vehicles: readonly VehiclePositionEvent[];
}) {
  const layers = useMemo(
    () => [
      new ScatterplotLayer<VehiclePositionEvent>({
        id: "vehicles",
        data: vehicles,
        getPosition: (vehicle) => [vehicle.longitude, vehicle.latitude],
        getFillColor: VEHICLE_COLOUR,
        radiusUnits: "pixels",
        getRadius: VEHICLE_RADIUS_PIXELS,
      }),
    ],
    [vehicles],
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
