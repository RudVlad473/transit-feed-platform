import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { type LiveSnapshot } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { fetchBasemapStyle } from "../api/fetch-basemap-style";
import { useDeckMetrics } from "../api/use-deck-metrics";
import { useFrameLoop } from "../api/use-frame-loop";
import { BASEMAP, VIEW } from "../config/map";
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
    // Called before any other hook with an effect, so the loop's effects stay the first to run.
    const frameLine = useFrameLoop({ deckRef, zoomRef, live, trailSeconds });

    // The basemap style with its dropped layer types removed; null until fetched, and the URL if it cannot be.
    const [basemap, setBasemap] = useState<StyleSpecification | string | null>(null);
    useEffect(() => {
        let current = true;
        void fetchBasemapStyle(styleUrl, BASEMAP.DROPPED_LAYER_TYPES).then((style) => {
            if (current) {
                setBasemap(style ?? styleUrl);
            }
        });
        return () => {
            current = false;
        };
    }, [styleUrl]);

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
