import { LinearInterpolator } from "@deck.gl/core";
import { type DeckGLRef } from "@deck.gl/react";
import { isNil } from "es-toolkit";
import { type RefObject, useLayoutEffect, useRef } from "react";

import { createFlatView, createTiltedView, type MapView, type Tilt } from "./create-map-view";
import { FLAT_CONTROLLER } from "./flat-controller";
import { VIEW, VIEW_CHANGE_MS } from "./view";

const TILT_INTERPOLATOR = new LinearInterpolator(["pitch", "bearing"]);

const isReducedMotionAsked = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Makes the map flat or tilted again, through the deck's own props: its view lives in deck.gl, and building the
 * element anew would drop the layers. A new `basemap` does build it anew, with the first view and controller, so both
 * are applied once more after it.
 */
export const useFlatView = ({
    deckRef,
    viewRef,
    isFlat,
    basemap,
}: {
    readonly deckRef: RefObject<DeckGLRef | null>;
    /** The present view, which this also writes when it changes the view at once. */
    readonly viewRef: RefObject<MapView>;
    readonly isFlat: boolean;
    readonly basemap: unknown;
}): void => {
    const tiltRef = useRef<Tilt>(VIEW);
    const wasFlatRef = useRef(false);
    const isTiltingRef = useRef(false);
    useLayoutEffect(() => {
        const deck = deckRef.current?.deck;
        // Not there yet in the first commit, when there is nothing to apply.
        if (isNil(deck)) {
            return;
        }
        const isTurned = isFlat !== wasFlatRef.current;
        wasFlatRef.current = isFlat;
        // Halfway back to the tilted view the present tilt is not the visitor's: the one already held stays.
        if (isTurned && isFlat && !isTiltingRef.current) {
            tiltRef.current = { pitch: viewRef.current.pitch, bearing: viewRef.current.bearing };
        }
        let view = viewRef.current;
        if (isFlat) {
            view = createFlatView(view);
        } else if (isTurned || isTiltingRef.current) {
            view = createTiltedView(view, tiltRef.current);
        }
        const transitionDuration = isTurned && !isReducedMotionAsked() ? VIEW_CHANGE_MS : 0;
        const isTilting = !isFlat && transitionDuration > 0;
        const endTilting = () => {
            isTiltingRef.current = false;
        };
        isTiltingRef.current = isTilting;
        // A transition reports its steps as view changes; a change at once reports nothing.
        if (transitionDuration === 0) {
            viewRef.current = view;
        }
        deck.setProps({
            controller: isFlat ? FLAT_CONTROLLER : true,
            initialViewState: {
                ...view,
                transitionDuration,
                transitionInterpolator: TILT_INTERPOLATOR,
                ...(isTilting ? { onTransitionEnd: endTilting, onTransitionInterrupt: endTilting } : {}),
            },
        });
    }, [deckRef, viewRef, isFlat, basemap]);
};
