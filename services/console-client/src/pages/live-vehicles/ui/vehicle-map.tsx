import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { type LiveSnapshot } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { fetchBasemapStyle } from "../api/fetch-basemap-style";
import { BASEMAP, VIEW } from "../config/map";
import { createFrameLayers } from "../lib/create-frame-layers";
import { DEBUG_REQUESTED } from "../lib/debug-flag";
import { formatMetrics, type MetricsSample } from "../lib/format-metrics";
import { createFrameWindow, formatFrameWindow } from "../lib/frame-stats";
import { LIGHTING_EFFECTS } from "../lib/lighting-effects";
import { createPlayhead } from "../lib/trail-playhead";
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
    // deck.gl diffs the layers' props on every frame, so unchanged data is not uploaded again.
    const [playhead] = useState(createPlayhead);
    const deckRef = useRef<DeckGLRef>(null);
    const liveRef = useRef(live);
    // The trail starts at the longest the store keeps; the slider shortens it.
    const [trailSeconds, setTrailSeconds] = useState<number>(PROJECT_SETTINGS.trail.seconds);
    const trailSecondsRef = useRef(trailSeconds);
    // The map's zoom as the last view change left it: the frame loop shows the 3D buildings from a zoom.
    const zoomRef = useRef<number>(VIEW.zoom);
    // The debug readout's 5 s frame window and its last closed line; unused without the flag.
    const [frameWindow] = useState(createFrameWindow);
    const [frameLine, setFrameLine] = useState("");
    // The last snapshot whose layers went to deck.gl, to count each snapshot's arrivals once.
    const drawnRef = useRef(live);
    // Declared before the frame loop, so a new snapshot is taken into the playhead before its next frame.
    useEffect(() => {
        liveRef.current = live;
        trailSecondsRef.current = trailSeconds;
        playhead.anchor(live);
    }, [live, trailSeconds, playhead]);
    /*
     * Each frame hands the layers to deck.gl directly. A React state update per frame re-rendered the
     * map component 60 times a second, and with it MapLibre's symbol placement, which held the opening
     * view at about 30 frames a second.
     */
    useEffect(() => {
        let frame = 0;
        const tick = (timestamp: number) => {
            deckRef.current?.deck?.setProps({
                layers: createFrameLayers(
                    liveRef.current,
                    playhead.at(Date.now()),
                    trailSecondsRef.current,
                    zoomRef.current,
                ),
            });
            if (DEBUG_REQUESTED) {
                // A snapshot is counted once, at the first tick that hands it to deck.gl.
                if (liveRef.current !== drawnRef.current) {
                    frameWindow.recordDraws(liveRef.current.arrivalsMs, timestamp);
                    drawnRef.current = liveRef.current;
                }
                const closed = frameWindow.recordFrame(timestamp);
                if (closed !== null) {
                    // One state update per 5 s window, so the overlay does not itself cost frames.
                    const line = formatFrameWindow(closed);
                    console.log(line);
                    setFrameLine(line);
                }
            }
            frame = requestAnimationFrame(tick);
        };
        /*
         * rAF stops in a background tab, so the first interval after a return is the hidden time, not a
         * frame. Snapshots that arrived meanwhile are marked drawn too, so their delays are not counted.
         */
        const discardWindow = () => {
            frameWindow.reset();
            drawnRef.current = liveRef.current;
        };
        if (DEBUG_REQUESTED) {
            document.addEventListener("visibilitychange", discardWindow);
        }
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("visibilitychange", discardWindow);
        };
    }, [playhead, frameWindow]);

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

    const [metricsLine, setMetricsLine] = useState("");
    // Without the debug flag in the address this is an empty object, so deck.gl gets neither prop and does no metrics work.
    const metricsProps = useMemo(
        () =>
            DEBUG_REQUESTED
                ? {
                      _onMetrics: (metrics: MetricsSample) => {
                          const line = formatMetrics(metrics);
                          console.info(line);
                          setMetricsLine(line);
                      },
                      deviceProps: { debugGPUTime: true },
                  }
                : {},
        [],
    );

    /*
     * Built once per style: with no layers prop that changes, a re-render for a new snapshot or a
     * metrics line does not reach deck.gl, whose layers come only from the frame loop above.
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
