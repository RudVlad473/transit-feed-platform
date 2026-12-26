import { MapIcon, SwitchGlyph, Toggle } from "@/shared/ui";

import { useIsWide } from "./use-is-wide";

export type MapControlsProps = {
    /** Without a map there is nothing to flatten or to bare. */
    readonly hasMap?: boolean;
    /** Whether the map is flat and seen from above. */
    readonly isFlat: boolean;
    readonly onFlatChange: (isFlat: boolean) => void;
    /** Whether the interface over the map is hidden. */
    readonly isHidden?: boolean;
    readonly onHiddenChange?: (isHidden: boolean) => void;
};

/** The map's own buttons, at the top right. */
export const MapControls = ({ isFlat, onFlatChange }: MapControlsProps) => {
    const isWide = useIsWide();
    const shownView = isFlat ? "2D" : "3D";

    return (
        <Toggle
            // On the desktop a switch says whether it is on; the phone's button fills instead.
            look={isWide ? "glass" : "filled"}
            size={isWide ? "regular" : "touch"}
            // With the view that is drawn on it, since a name has to hold the words that are seen (WCAG 2.5.3).
            aria-label={`Tactical map, ${shownView}`}
            pressed={isFlat}
            onPressedChange={(pressed) => {
                onFlatChange(pressed);
            }}
        >
            <MapIcon className={isWide ? undefined : "size-4.5"} />

            {isWide ? (
                <>
                    <span>Tactical map</span>

                    <SwitchGlyph />
                </>
            ) : null}

            {/* The space, which the layout drops, keeps the words and the view apart in the button's text. */}
            <span className={isWide ? "w-4.5 text-left text-ink-muted tabular-nums" : "tabular-nums"}>
                {` ${shownView}`}
            </span>
        </Toggle>
    );
};
