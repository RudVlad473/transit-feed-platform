import { LinearInterpolator } from "@deck.gl/core";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { createFlatView, createTiltedView, type MapView, type Tilt } from "./create-map-view";
import { FLAT_CONTROLLER } from "./flat-controller";
import { VIEW, VIEW_CHANGE_MS } from "./view";

const TILT_INTERPOLATOR = new LinearInterpolator(["pitch", "bearing"]);

const isReducedMotionAsked = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the deck's element is given about its view. A new `initialViewState` is what moves the map. */
type Camera = {
    readonly initialViewState: MapView & Record<string, unknown>;
    readonly controller: typeof FLAT_CONTROLLER | true;
};

/**
 * Makes the map flat or tilted again. Both go in as props of the deck's element and never through `deck.setProps`:
 * @deck.gl/react 9.4.2 hands the deck the element's props again on each of its own renders (under React 19 `forwardRef`
 * gives it a new props object every time), so a view or controller set on the deck alone is undone by the next view
 * change.
 */
export const useFlatView = ({
    viewRef,
    isFlat,
}: {
    /** The present view, which this also writes when it changes the view at once. */
    readonly viewRef: RefObject<MapView>;
    readonly isFlat: boolean;
}): Camera => {
    const [camera, setCamera] = useState<Camera>({ initialViewState: VIEW, controller: true });
    const tiltRef = useRef<Tilt>(VIEW);
    const wasFlatRef = useRef(false);
    const isTiltingRef = useRef(false);
    useLayoutEffect(() => {
        if (isFlat === wasFlatRef.current) {
            return;
        }
        wasFlatRef.current = isFlat;
        // Halfway back to the tilted view the present tilt is not the visitor's: the one already held stays.
        if (isFlat && !isTiltingRef.current) {
            tiltRef.current = { pitch: viewRef.current.pitch, bearing: viewRef.current.bearing };
        }
        const view = isFlat ? createFlatView(viewRef.current) : createTiltedView(viewRef.current, tiltRef.current);
        const transitionDuration = isReducedMotionAsked() ? 0 : VIEW_CHANGE_MS;
        const isTilting = !isFlat && transitionDuration > 0;
        const endTilting = () => {
            isTiltingRef.current = false;
        };
        isTiltingRef.current = isTilting;
        // A transition reports its steps as view changes; a change at once reports nothing.
        if (transitionDuration === 0) {
            viewRef.current = view;
        }
        setCamera({
            controller: isFlat ? FLAT_CONTROLLER : true,
            initialViewState: {
                ...view,
                transitionDuration,
                transitionInterpolator: TILT_INTERPOLATOR,
                ...(isTilting ? { onTransitionEnd: endTilting, onTransitionInterrupt: endTilting } : {}),
            },
        });
    }, [viewRef, isFlat]);

    return camera;
};
