import { type DeckGLRef } from "@deck.gl/react";
import { isNil } from "es-toolkit";
import { type RefObject, useEffect, useRef } from "react";

import {
    selectHaltRings,
    selectLastLiveBatch,
    selectNewestEventSeconds,
    selectPastHaltRings,
    selectReceivedAtMs,
    selectSnapshotAtMs,
    selectTrails,
    useVehicleStore,
    type VehicleStore,
} from "@/entities/vehicle";

import { DEBUG_REQUESTED } from "../debug/debug-flag";
import { useDebugLineStore } from "../debug/debug-line-store";
import { createFrameWindow, formatFrameWindow } from "../debug/frame-stats";
import { CURSOR_KIND, type CursorTarget } from "../history-cursor/cursor-kind";
import { useCursorStore } from "../history-cursor/cursor-store";
import { useRecordingHistoryStore } from "../history-cursor/recording-history-store";
import { resolveCursorStatus } from "../history-cursor/resolve-cursor-status";
import { useLatencyStore } from "../latency/latency-store";
import { createLatencyWindow } from "../latency/latency-window";
import { selectOffsetMs, useServerClockStore } from "../latency/server-clock-store";
import { createFrameLayers } from "./create-frame-layers";
import { type MapView } from "./create-map-view";
import { createModeFilter } from "./filter-by-mode";
import { LATENCY_PUBLISHING } from "./latency-publishing";
import { type LegendMode } from "./legend-mode";
import { type FrameSource, selectFrameSource } from "./select-frame-source";
import { createPlayhead } from "./trail-playhead";

/*
 * One of each for the page, which has one map: a second caller would share them, and they outlive
 * an unmount.
 */
const playhead = createPlayhead();
// The debug readout's 5 s frame window; unused without the flag.
const frameWindow = createFrameWindow();
const latencyWindow = createLatencyWindow();

const applySnapshotToPlayhead = (state: VehicleStore) => {
    playhead.anchor({ newestEventSeconds: selectNewestEventSeconds(state), takenAtMs: selectSnapshotAtMs(state) });
};

/** Draws the layers into `deckRef` on every animation frame, and writes the debug frame line. */
export const useFrameLoop = ({
    deckRef,
    viewRef,
    trailSeconds,
    isFlat,
    hiddenModes,
}: {
    readonly deckRef: RefObject<DeckGLRef | null>;
    readonly viewRef: RefObject<MapView>;
    readonly trailSeconds: number;
    readonly isFlat: boolean;
    readonly hiddenModes: ReadonlySet<LegendMode>;
}): void => {
    // What the visitor chose about the picture, which each frame reads without the loop starting again.
    const choiceRef = useRef({ trailSeconds, isFlat, hiddenModes });
    useEffect(() => {
        choiceRef.current = { trailSeconds, isFlat, hiddenModes };
    }, [trailSeconds, isFlat, hiddenModes]);
    // Layers go to deck.gl directly, never through React state: docs/engineering-practices/PERFORMANCE.md.
    useEffect(() => {
        let frame = 0;
        // The receipt times of the last snapshot whose layers went to deck.gl, to count each snapshot's once.
        let drawn = selectReceivedAtMs(useVehicleStore.getState());
        let publishedAtMs = 0;
        let source: FrameSource | null = null;
        const filterByMode = createModeFilter();
        // A subscriber hears only later changes, so what the store already holds is anchored here.
        applySnapshotToPlayhead(useVehicleStore.getState());
        const unsubscribe = useVehicleStore.subscribe((state, previous) => {
            if (
                selectTrails(state) !== selectTrails(previous) ||
                selectNewestEventSeconds(state) !== selectNewestEventSeconds(previous) ||
                selectSnapshotAtMs(state) !== selectSnapshotAtMs(previous)
            ) {
                applySnapshotToPlayhead(state);
            }
            // Taken here and not in the tick, which would miss a batch when a frame lasts over a second.
            if (selectLastLiveBatch(state) !== selectLastLiveBatch(previous)) {
                latencyWindow.addReports(selectLastLiveBatch(state));
            }
        });
        /*
         * A past view says nothing about latency or about how live frames draw, so both windows stop for it and
         * start over on the return.
         */
        const followCursor = (kind: CursorTarget["kind"]) => {
            if (kind === CURSOR_KIND.PAST) {
                latencyWindow.pause();
                return;
            }
            latencyWindow.resume();
            frameWindow.reset();
            drawn = selectReceivedAtMs(useVehicleStore.getState());
        };
        // The window outlives an unmount, and the cursor may have moved meanwhile.
        followCursor(useCursorStore.getState().target.kind);
        const unfollowCursor = useCursorStore.subscribe((state, previous) => {
            if (state.target.kind !== previous.target.kind) {
                followCursor(state.target.kind);
            }
        });
        const tick = (timestamp: number) => {
            const state = useVehicleStore.getState();
            const nowMs = Date.now();
            // Advanced also in a past view, so that a return to live finds it where it belongs.
            const playheadSeconds = playhead.at(nowMs);
            const cursor = useCursorStore.getState();
            const status = resolveCursorStatus(cursor, useRecordingHistoryStore.getState().history);
            // While a past moment has no picture the last one is drawn again, so the visitor's choices still hold.
            source =
                selectFrameSource(status, cursor.picture, {
                    trails: selectTrails(state),
                    haltRings: selectHaltRings(state),
                    pastHaltRings: selectPastHaltRings(state),
                    playheadSeconds,
                }) ?? source;
            // deck.gl diffs the layers' props, so handing them over every frame does not upload unchanged data again.
            if (!isNil(source)) {
                // After the choice of source, so that it holds for the past picture too.
                const shown = filterByMode(source, choiceRef.current.hiddenModes);
                deckRef.current?.deck?.setProps({
                    layers: createFrameLayers(
                        shown.trails,
                        shown.haltRings,
                        shown.pastHaltRings,
                        shown.playheadSeconds,
                        choiceRef.current.trailSeconds,
                        viewRef.current.zoom,
                        choiceRef.current.isFlat,
                    ),
                });
            }
            const offsetMs = selectOffsetMs(useServerClockStore.getState());
            const serverNowMs = isNil(offsetMs) ? null : nowMs + offsetMs;
            latencyWindow.recordFrame(playheadSeconds, serverNowMs);
            // One state update a second, so the meter does not itself cost frames.
            if (!isNil(serverNowMs) && nowMs - publishedAtMs >= LATENCY_PUBLISHING.INTERVAL_MS) {
                useLatencyStore.getState().receiveAverages(latencyWindow.averages(serverNowMs));
                publishedAtMs = nowMs;
            }
            if (DEBUG_REQUESTED && useCursorStore.getState().target.kind === CURSOR_KIND.LIVE) {
                const receivedAtMs = selectReceivedAtMs(state);
                if (receivedAtMs !== drawn) {
                    frameWindow.recordDraws(receivedAtMs, timestamp);
                    drawn = receivedAtMs;
                }
                const closed = frameWindow.recordFrame(timestamp);
                if (!isNil(closed)) {
                    // One state update per 5 s window, so the overlay does not itself cost frames.
                    const line = formatFrameWindow(closed);
                    console.log(line);
                    useDebugLineStore.getState().receiveFrameLine(line);
                }
            }
            frame = requestAnimationFrame(tick);
        };
        /*
         * rAF stops in a background tab, so the first interval after a return is the hidden time, not a
         * frame. Snapshots that arrived meanwhile are marked drawn too, so their delays are not counted.
         */
        const discardWindows = () => {
            latencyWindow.reset();
            frameWindow.reset();
            drawn = selectReceivedAtMs(useVehicleStore.getState());
        };
        document.addEventListener("visibilitychange", discardWindows);
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            unsubscribe();
            unfollowCursor();
            document.removeEventListener("visibilitychange", discardWindows);
            // The figures are of the frames this loop drew; with the map gone they would stand there for good.
            useLatencyStore.getState().receiveAverages({ eventToScreenSeconds: null, ingestToScreenSeconds: null });
        };
        // deckRef and viewRef are the caller's stable ref objects, so the loop still starts once.
    }, [deckRef, viewRef]);
};
