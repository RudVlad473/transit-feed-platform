import { type MapViewState } from "@deck.gl/core";
import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { isNil } from "es-toolkit";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useMemo, useRef } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { createDeckMetricsProps } from "../debug/create-deck-metrics-props";
import { useDebugLineStore } from "../debug/debug-line-store";
import { type MapView as View } from "./create-map-view";
import { type LegendMode } from "./legend-mode";
import { LIGHTING_EFFECTS } from "./lighting-effects";
import { useBasemapStyle } from "./use-basemap-style";
import { useFlatView } from "./use-flat-view";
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
    isFlat,
    hiddenModes,
}: {
    readonly styleUrl: string;
    /** The legend entries whose Vehicles the map leaves out. */
    readonly hiddenModes: ReadonlySet<LegendMode>;
    /** How long a trail is drawn, which the page's slider sets. */
    readonly trailSeconds: number;
    /** Whether the map is flat and seen from above, which the page's button sets. */
    readonly isFlat: boolean;
}) => {
    const deckRef = useRef<DeckGLRef>(null);
    // The view as the last change left it: the flat view is made from it, and the 3D buildings show from a zoom.
    const viewRef = useRef<View>(VIEW);
    useFrameLoop({ deckRef, viewRef, trailSeconds, isFlat, hiddenModes });
    const basemap = useBasemapStyle(styleUrl);
    const { initialViewState, controller } = useFlatView({ viewRef, isFlat });

    /*
     * Only a new basemap or a new view from the button rebuilds the element. For each new element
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
                initialViewState={initialViewState}
                controller={controller}
                onViewStateChange={({ viewState }) => {
                    const { longitude, latitude, zoom, pitch = 0, bearing = 0 } = viewState as MapViewState;
                    viewRef.current = { longitude, latitude, zoom, pitch, bearing };
                }}
                {...createDeckMetricsProps(useDebugLineStore.getState().receiveMetricsLine)}
            >
                {isNil(basemap) ? null : <MapView reuseMaps={true} mapStyle={basemap} attributionControl={false} />}
            </DeckGL>
        ),
        [basemap, initialViewState, controller],
    );

    return deck;
};
