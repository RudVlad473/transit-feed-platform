import { type DeckGLRef } from "@deck.gl/react";
import { type RefObject, useEffect, useRef, useState } from "react";

import { type LiveSnapshot } from "@/entities/vehicle";

import { createFrameLayers } from "../lib/create-frame-layers";
import { DEBUG_REQUESTED } from "../lib/debug-flag";
import { createFrameWindow, formatFrameWindow } from "../lib/frame-stats";
import { createPlayhead } from "../lib/trail-playhead";

/*
 * One of each for the page, which has one map: a second caller would share them, and they outlive
 * an unmount.
 */
const playhead = createPlayhead();
// The debug readout's 5 s frame window; unused without the flag.
const frameWindow = createFrameWindow();

/** Draws the layers into `deckRef` on every animation frame, and returns the debug frame line. */
export const useFrameLoop = ({
    deckRef,
    zoomRef,
    live,
    trailSeconds,
}: {
    readonly deckRef: RefObject<DeckGLRef | null>;
    readonly zoomRef: RefObject<number>;
    readonly live: LiveSnapshot;
    readonly trailSeconds: number;
}): string => {
    // deck.gl diffs the layers' props on every frame, so unchanged data is not uploaded again.
    const liveRef = useRef(live);
    const trailSecondsRef = useRef(trailSeconds);
    // The last closed line of the debug frame window.
    const [frameLine, setFrameLine] = useState("");
    // The last snapshot whose layers went to deck.gl, to count each snapshot's arrivals once.
    const drawnRef = useRef(live);
    // Declared before the frame loop, so a new snapshot is taken into the playhead before its next frame.
    useEffect(() => {
        liveRef.current = live;
        trailSecondsRef.current = trailSeconds;
        playhead.anchor(live);
    }, [live, trailSeconds]);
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
        // deckRef and zoomRef are the caller's stable ref objects, so the loop still starts once.
    }, [deckRef, zoomRef]);

    return frameLine;
};
