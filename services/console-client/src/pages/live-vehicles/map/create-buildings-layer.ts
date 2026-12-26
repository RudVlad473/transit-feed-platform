import { DataFilterExtension, type DataFilterExtensionProps } from "@deck.gl/extensions";
import { MVTLayer } from "@deck.gl/geo-layers";
import { MVTLoader } from "@loaders.gl/mvt";
import buildingTileWorkerUrl from "@loaders.gl/mvt/mvt-worker.js?worker&url";

import { type BuildingProperties, getBuildingHeight, isHidden3d } from "./building-feature";
import { BUILDINGS } from "./buildings";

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

type BuildingFeature = { readonly properties: BuildingProperties };

const getHeightOfBuilding = (feature: BuildingFeature): number => getBuildingHeight(feature.properties);

/** 1 for the shell of a building whose parts are drawn instead, 0 for a feature that is drawn. */
const getHiddenFlagOfBuilding = (feature: BuildingFeature): number => (isHidden3d(feature.properties) ? 1 : 0);

// The buildings keep the features whose flag is inside this range, which is the flag 0.
const BUILDING_FILTER_RANGE: [number, number] = [0, 0];
const BUILDING_EXTENSIONS = [new DataFilterExtension({ filterSize: 1 })];

/** The 3D buildings. Not drawn in the flat view, where their roofs would double the basemap's own outlines. */
export const createBuildingsLayer = (zoom: number, isFlat: boolean) =>
    new MVTLayer<BuildingProperties, DataFilterExtensionProps<BuildingFeature>>({
        id: "buildings",
        data: BUILDINGS.TILEJSON_URL,
        visible: !isFlat && zoom >= BUILDINGS.VISIBLE_FROM_ZOOM,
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
    });
