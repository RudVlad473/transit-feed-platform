import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useMemo, useRef, useState } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { type LiveSnapshot } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { useBasemapStyle } from "../api/use-basemap-style";
import { useDeckMetrics } from "../api/use-deck-metrics";
import { useFrameLoop } from "../api/use-frame-loop";
import { VIEW } from "../config/view";
import { DEBUG_REQUESTED } from "../lib/debug-flag";
import { LIGHTING_EFFECTS } from "../lib/lighting-effects";
import { Attribution } from "./attribution";
import { DebugReadout } from "./debug-readout";
import { TrailControl } from "./trail-control";
import { VehicleLegend } from "./vehicle-legend";

/*
 * MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
 * build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
 * MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
 */
setWorkerUrl(workerUrl);

const NO_LAYERS: never[] = [];

export const VehicleMap = ({ styleUrl, live }: { readonly styleUrl: string; readonly live: LiveSnapshot }) => {
    const deckRef = useRef<DeckGLRef>(null);
    // The trail starts at the longest the store keeps; the slider shortens it.
    const [trailSeconds, setTrailSeconds] = useState<number>(PROJECT_SETTINGS.trail.seconds);
    // The map's zoom as the last view change left it: the frame loop shows the 3D buildings from a zoom.
    const zoomRef = useRef<number>(VIEW.zoom);
    const frameLine = useFrameLoop({ deckRef, zoomRef, live, trailSeconds });
    const basemap = useBasemapStyle(styleUrl);
    const { metricsLine, metricsProps } = useDeckMetrics();

    /*
     * Built once per style: with no layers prop that changes, a re-render for a new snapshot or a
     * metrics line does not reach deck.gl, whose layers come only from useFrameLoop.
     */
    const deck = useMemo(
        () => (
            <DeckGL
                ref={deckRef}
                layers={NO_LAYERS}
                effects={LIGHTING_EFFECTS}
                initialViewState={VIEW}
                controller={true}
                onViewStateChange={({ viewState }) => {
                    if ("zoom" in viewState && typeof viewState.zoom === "number") {
                        zoomRef.current = viewState.zoom;
                    }
                }}
                {...metricsProps}
            >
                {basemap === null ? null : <MapView reuseMaps={true} mapStyle={basemap} attributionControl={false} />}
            </DeckGL>
        ),
        [metricsProps, basemap],
    );

    return (
        <>
            {deck}

            <TrailControl
                seconds={trailSeconds}
                maxSeconds={PROJECT_SETTINGS.trail.seconds}
                onChange={setTrailSeconds}
            />

            <VehicleLegend />

            {DEBUG_REQUESTED ? <DebugReadout metricsLine={metricsLine} frameLine={frameLine} /> : null}

            <Attribution />
        </>
    );
};
