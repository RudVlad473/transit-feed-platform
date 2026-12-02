import { AmbientLight, type Color, LightingEffect, PointLight } from "@deck.gl/core";
import { DataFilterExtension, type DataFilterExtensionProps } from "@deck.gl/extensions";
import { MVTLayer, TripsLayer } from "@deck.gl/geo-layers";
import { PolygonLayer } from "@deck.gl/layers";
import DeckGL, { type DeckGLRef } from "@deck.gl/react";
import { MVTLoader } from "@loaders.gl/mvt";
import buildingTileWorkerUrl from "@loaders.gl/mvt/mvt-worker.js?worker&url";
import { setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapView } from "react-map-gl/maplibre";

import { type LiveSnapshot, type VehicleTrail } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { fetchBasemapStyle } from "../api/fetch-basemap-style";
import { BASEMAP, BUILDINGS, GROUND, LIGHTING, TRAIL_STYLE, VIEW } from "../config/map";
import { type BuildingProperties, getBuildingHeight, isHidden3d } from "../lib/building-feature";
import { isDebugRequested } from "../lib/debug-flag";
import { formatMetrics, type MetricsSample } from "../lib/format-metrics";
import { createFrameWindow, formatFrameWindow } from "../lib/frame-stats";
import { getTrailColour } from "../lib/trail-colour";
import { createPlayhead } from "../lib/trail-playhead";
import { TrailControl } from "./trail-control";
import { VehicleLegend } from "./vehicle-legend";

/*
 * MapLibre 6 looks for maplibre-gl-worker.mjs beside its own chunk, a name no bundler sees, so the
 * build emitted no worker and the basemap stayed blank. This has Vite bundle the worker and hands
 * MapLibre its URL (same origin, so the page's worker-src 'self' allows it).
 */
setWorkerUrl(workerUrl);

/*
 * Everything that must keep its identity between renders is a module-level constant, so a render
 * does not reload tiles: deck.gl compares these by reference.
 */
const BUILDING_LOADERS = [MVTLoader];
const BUILDING_LOAD_OPTIONS = {
    mvt: {
        // Only the building layer of a tile is read; the rest of the tile is not parsed.
        layers: ["building"],
        /*
         * Without a workerUrl, loaders.gl builds an unpkg.com address for its parse worker, which the
         * page's Content-Security-Policy refuses. The script shipped in @loaders.gl/mvt is bundled by
         * Vite and served from the page's own origin, which worker-src 'self' allows, so the tile
         * parse runs off the main thread.
         */
        workerUrl: buildingTileWorkerUrl,
    },
};
const BUILDING_FILL = [...BUILDINGS.FILL_COLOUR] as [number, number, number];
const BUILDING_MATERIAL = {
    ...BUILDINGS.MATERIAL,
    specularColor: [...BUILDINGS.MATERIAL.specularColor] as [number, number, number],
};
/*
 * The example sets shadowEnabled: false on its trails. deck.gl 9.4.2 reads that prop in its shadow
 * pass but does not declare it in TripsLayer's props, so a literal would not type-check; spreading
 * this object keeps the example's value without a cast.
 */
const NO_SHADOW = { shadowEnabled: false };

/** A trail's colour by the mode of its vehicle; a module-level function so its identity is stable between renders. */
const getColourOfTrail = (trail: VehicleTrail): Color => getTrailColour(trail.mode);

// `?debug=1` (or its alias `?metrics`) in the page address turns on the debug readout; read once per page load.
const DEBUG_REQUESTED = isDebugRequested(window.location.search);

type BuildingFeature = { readonly properties: BuildingProperties };

/** A building's height in metres, from its tile feature's render_height. */
const getHeightOfBuilding = (feature: BuildingFeature): number => getBuildingHeight(feature.properties);

/** 1 for the shell of a building whose parts are drawn instead, 0 for a feature that is drawn. */
const getHiddenFlagOfBuilding = (feature: BuildingFeature): number => (isHidden3d(feature.properties) ? 1 : 0);

// The buildings keep the features whose flag is inside this range, which is the flag 0.
const BUILDING_FILTER_RANGE: [number, number] = [0, 0];
const BUILDING_EXTENSIONS = [new DataFilterExtension({ filterSize: 1 })];

// The trips example's lights, placed from the view centre as the example places them from its own.
const LIGHTS = new LightingEffect({
    ambientLight: new AmbientLight({
        color: [...LIGHTING.AMBIENT.COLOUR],
        intensity: LIGHTING.AMBIENT.INTENSITY,
    }),
    pointLight: new PointLight({
        color: [...LIGHTING.POINT.COLOUR],
        intensity: LIGHTING.POINT.INTENSITY,
        position: [
            VIEW.longitude + LIGHTING.POINT.LONGITUDE_OFFSET,
            VIEW.latitude + LIGHTING.POINT.LATITUDE_OFFSET,
            LIGHTING.POINT.HEIGHT_METRES,
        ],
    }),
});
const EFFECTS = [LIGHTS];

// The example's ground layer: its square has the view centre as its north-east corner.
type GroundPolygon = [number, number][];
const GROUND_POLYGONS: GroundPolygon[] = [
    [
        [VIEW.longitude, VIEW.latitude - GROUND.SIZE_DEGREES],
        [VIEW.longitude - GROUND.SIZE_DEGREES, VIEW.latitude - GROUND.SIZE_DEGREES],
        [VIEW.longitude - GROUND.SIZE_DEGREES, VIEW.latitude],
        [VIEW.longitude, VIEW.latitude],
    ],
];
const GROUND_FILL = [...GROUND.FILL_COLOUR] as [number, number, number, number];

const getGroundPolygon = (polygon: GroundPolygon): GroundPolygon => polygon;

const NO_LAYERS: never[] = [];

/** The layers at the playhead `time`: the ground, the trails, then the buildings, as in deck.gl's trips example. */
const createFrameLayers = (live: LiveSnapshot, time: number, trailSeconds: number, zoom: number) => [
    new PolygonLayer<GroundPolygon>({
        id: "ground",
        data: GROUND_POLYGONS,
        getPolygon: getGroundPolygon,
        stroked: false,
        getFillColor: GROUND_FILL,
    }),
    new TripsLayer<VehicleTrail>({
        id: "trails",
        data: live.trails,
        getPath: (trail) => trail.path as [number, number][],
        getTimestamps: (trail) => trail.eventSeconds as number[],
        getColor: getColourOfTrail,
        opacity: TRAIL_STYLE.OPACITY,
        widthMinPixels: TRAIL_STYLE.WIDTH_PIXELS,
        capRounded: true,
        jointRounded: true,
        trailLength: trailSeconds,
        currentTime: time,
        ...NO_SHADOW,
    }),
    new MVTLayer<BuildingProperties, DataFilterExtensionProps<BuildingFeature>>({
        id: "buildings",
        data: BUILDINGS.TILEJSON_URL,
        visible: zoom >= BUILDINGS.VISIBLE_FROM_ZOOM,
        extent: [...BUILDINGS.EXTENT],
        minZoom: BUILDINGS.MIN_ZOOM,
        zoomOffset: BUILDINGS.ZOOM_OFFSET,
        maxCacheSize: BUILDINGS.MAX_CACHED_TILES,
        loaders: BUILDING_LOADERS,
        loadOptions: BUILDING_LOAD_OPTIONS,
        extruded: true,
        wireframe: false,
        opacity: BUILDINGS.OPACITY,
        getFillColor: BUILDING_FILL,
        material: BUILDING_MATERIAL,
        getElevation: getHeightOfBuilding,
        extensions: BUILDING_EXTENSIONS,
        getFilterValue: getHiddenFlagOfBuilding,
        filterRange: BUILDING_FILTER_RANGE,
    }),
];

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
                effects={EFFECTS}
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

// deck.gl's line first, so the page text still has a line that starts with `fps`; the frame line second.
const DebugReadout = ({ metricsLine, frameLine }: { readonly metricsLine: string; readonly frameLine: string }) => (
    <p className="absolute top-0 left-0 z-1 m-0 bg-surface/50 px-1.25 font-mono text-xs/5 text-ink">
        <span className="block">{metricsLine}</span>

        <span className="block">{frameLine}</span>
    </p>
);

/*
 * DeckGL forces its Map child under the deck.gl canvas (z-index -1), so MapLibre's own attribution
 * control would be drawn but covered: its links could not be clicked. This is the same text and
 * links, expanded and never behind a button, in an element above the canvas. It is the terms of use
 * of OpenFreeMap's tiles (ADR 0011); a change of provider is a change of this text as well.
 * Above the deck.gl canvas (its wrapper is z-index 0), styled like MapLibre's own attribution.
 */
const ATTRIBUTION_LINK = "text-attribution-link";

/*
 * The inline text and its `{" "}` spaces cannot take the blank lines react/jsx-newline asks for:
 * Prettier removes them again, so the two would fight. The spaces are the text the attribution test reads.
 */
/* eslint-disable react/jsx-newline */
const Attribution = () => (
    <p className="absolute right-0 bottom-0 z-1 m-0 bg-surface/50 px-1.25 font-attribution text-xs/5">
        <a className={ATTRIBUTION_LINK} href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
        </a>{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
            © OpenMapTiles
        </a>{" "}
        Data from{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
        </a>
    </p>
);
/* eslint-enable react/jsx-newline */
