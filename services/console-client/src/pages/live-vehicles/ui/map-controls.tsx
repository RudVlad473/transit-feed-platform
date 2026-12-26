export type MapControlsProps = {
    /** Whether the map is flat and seen from above. */
    readonly isFlat: boolean;
    readonly onFlatChange: (isFlat: boolean) => void;
};

/** The map's own buttons, at the top right. */
export const MapControls = (_props: MapControlsProps) => null;
