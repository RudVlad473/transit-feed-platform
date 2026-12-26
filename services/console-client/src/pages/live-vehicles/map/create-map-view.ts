/** What the map is looked at from. */
export type MapView = {
    readonly longitude: number;
    readonly latitude: number;
    readonly zoom: number;
    readonly pitch: number;
    readonly bearing: number;
};

export type Tilt = Pick<MapView, "pitch" | "bearing">;

/** Straight down with north up, at the same place and zoom. */
export const createFlatView = (view: MapView): MapView => ({ ...view, pitch: 0, bearing: 0 });

/** The same place and zoom, tilted and turned as `tilt` says. */
export const createTiltedView = (view: MapView, { pitch, bearing }: Tilt): MapView => ({ ...view, pitch, bearing });
