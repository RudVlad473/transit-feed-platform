/**
 * The fields of a tile feature of the OpenMapTiles building layer that the page reads, as
 * OpenFreeMap's TileJSON lists them. A feature need not carry either: the tile omits `hide_3d`
 * instead of sending false.
 */
export interface BuildingProperties {
    /** The height of the building part in metres. */
    readonly render_height?: number;
    /** Present and true on the shell of a building whose parts are separate features. */
    readonly hide_3d?: boolean;
}

/**
 * A building's height in metres: its render_height, or 0 (a flat footprint) when the feature has
 * none, so a missing value never becomes NaN in a layer attribute. The base of a part that floats
 * (render_min_height above 0) is ignored because deck.gl's extruded layer takes no base: such a
 * part is drawn from the ground.
 */
export function buildingHeight(properties: BuildingProperties): number {
    return typeof properties.render_height === "number" ? properties.render_height : 0;
}

/**
 * Whether a feature is left out of the 3D drawing. A feature with `hide_3d` is the shell of a
 * building whose parts are drawn as features of their own, so drawing both would double the
 * volume; OpenFreeMap's own 3D building layer filters it out the same way.
 */
export function isHidden3d(properties: BuildingProperties): boolean {
    return properties.hide_3d === true;
}
