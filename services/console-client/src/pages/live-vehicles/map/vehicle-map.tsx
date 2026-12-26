import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { isNil } from "es-toolkit";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useMemo, useRef } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { createDeckMetricsProps } from "../debug/create-deck-metrics-props";
import { useDebugLineStore } from "../debug/debug-line-store";
import { LIGHTING_EFFECTS } from "./lighting-effects";
import { useBasemapStyle } from "./use-basemap-style";
import { useFrameLoop } from "./use-frame-loop";
import { VIEW } from "./view";

/*
 * MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
 * build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
 * MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
 */
setWorkerUrl(workerUrl);

const NO_LAYERS: never[] = [];

export const VehicleMap = ({
    styleUrl,
    trailSeconds,
}: {
    readonly styleUrl: string;
    /** How long a trail is drawn, which the page's slider sets. */
    readonly trailSeconds: number;
}) => {
    const deckRef = useRef<DeckGLRef>(null);
    // The map's zoom as the last view change left it: the frame loop shows the 3D buildings from a zoom.
    const zoomRef = useRef<number>(VIEW.zoom);
    useFrameLoop({ deckRef, zoomRef, trailSeconds });
    const basemap = useBasemapStyle(styleUrl);

    /*
     * Only a new basemap rebuilds the element. For each new element
     * @deck.gl/react 9.4.2 calls deck.setProps with the `layers` prop, which is empty here, over the
     * layers the frame loop handed to the same deck, so a snapshot, a slider move or a debug line must
     * not reach DeckGL. This was read in its src/deckgl.ts and no test holds it.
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
                {...createDeckMetricsProps(useDebugLineStore.getState().receiveMetricsLine)}
            >
                {isNil(basemap) ? null : <MapView reuseMaps={true} mapStyle={basemap} attributionControl={false} />}
            </DeckGL>
        ),
        [basemap],
    );

    return deck;
};
