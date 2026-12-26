/** What the map is looked at from. */
export type MapView = {
    readonly longitude: number;
    readonly latitude: number;
    readonly zoom: number;
    readonly pitch: number;
    readonly bearing: number;
};

export type Tilt = Pick<MapView, "pitch" | "bearing">;

export const createFlatView = (view: MapView): MapView => view;

export const createTiltedView = (view: MapView, _tilt: Tilt): MapView => view;
