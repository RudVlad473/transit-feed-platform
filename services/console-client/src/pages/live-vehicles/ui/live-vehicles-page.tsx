import { useRef, useState } from "react";

import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { DEBUG_REQUESTED } from "../debug/debug-flag";
import { DebugReadout } from "../debug/debug-readout";
import { ConnectedStalenessBanner } from "../feed-health/connected-staleness-banner";
import { CursorAnnouncement } from "../history-cursor/cursor-announcement";
import { PastMark } from "../history-cursor/past-mark";
import { PastPanel } from "../history-cursor/past-panel";
import { PastVeil } from "../history-cursor/past-veil";
import { TimeSection } from "../history-cursor/time-section";
import { useRecordingHistory } from "../history-cursor/use-recording-history";
import { useSnapshotLookup } from "../history-cursor/use-snapshot-lookup";
import { getServerNowMs } from "../latency/server-clock-store";
import { useServerClockSync } from "../latency/use-server-clock-sync";
import { isWebgl2Supported } from "../map/is-webgl2-supported";
import { type LegendMode } from "../map/legend-mode";
import { VehicleMap } from "../map/vehicle-map";
import { Attribution } from "./attribution";
import { ConnectedStatusSection } from "./connected-status-section";
import { MapControls } from "./map-controls";
import { MapErrorBoundary } from "./map-error-boundary";
import { MapUnavailable } from "./map-unavailable";
import { PageOverlay } from "./page-overlay";
import { TrailControl } from "./trail-control";
import { VehicleLegend } from "./vehicle-legend";

const HAS_WEBGL2 = isWebgl2Supported();

export const LiveVehiclesPage = () => {
    useVehicleStream();
    useServerClockSync();
    useRecordingHistory();
    useSnapshotLookup();
    // The trail starts at the longest the store keeps; the slider shortens it.
    const [trailSeconds, setTrailSeconds] = useState<number>(PROJECT_SETTINGS.trail.seconds);
    const handleTrailSecondsChange = (seconds: number) => {
        setTrailSeconds(seconds);
    };
    const trackRef = useRef<HTMLInputElement>(null);
    const hideButtonRef = useRef<HTMLButtonElement>(null);
    const [isHidden, setIsHidden] = useState(false);
    const handleHiddenChange = (next: boolean) => {
        setIsHidden(next);
    };
    const [isFlat, setIsFlat] = useState(false);
    const handleFlatChange = (next: boolean) => {
        setIsFlat(next);
    };
    // A new set on each change: the frame loop filters again only for a new one.
    const [hiddenModes, setHiddenModes] = useState<ReadonlySet<LegendMode>>(() => new Set());
    const handleModeToggle = (mode: LegendMode) => {
        setHiddenModes((hidden) => {
            const next = new Set(hidden);
            if (!next.delete(mode)) {
                next.add(mode);
            }
            return next;
        });
    };

    return (
        // The dynamic height, so that a phone's address bar does not cover what stands at the bottom.
        <main className="relative h-dvh overflow-hidden">
            <section className="absolute inset-0" aria-label="Vehicle map">
                {HAS_WEBGL2 ? (
                    <MapErrorBoundary>
                        <VehicleMap
                            styleUrl={PROJECT_SETTINGS.map.style_url}
                            trailSeconds={trailSeconds}
                            isFlat={isFlat}
                            hiddenModes={hiddenModes}
                        />
                    </MapErrorBoundary>
                ) : (
                    <MapUnavailable />
                )}
            </section>

            <PastVeil />

            <PastPanel
                readNowMs={getServerNowMs}
                onFocusLost={() => {
                    // The hidden interface's track takes no focus.
                    (isHidden ? hideButtonRef : trackRef).current?.focus();
                }}
            />

            <CursorAnnouncement />

            <PageOverlay
                isHidden={isHidden}
                status={
                    <>
                        <ConnectedStatusSection />

                        {DEBUG_REQUESTED ? <DebugReadout /> : null}
                    </>
                }
                // The two never show together: the banner is down in a past view, and the mark is up only there.
                notice={<ConnectedStalenessBanner />}
                mark={<PastMark readNowMs={getServerNowMs} />}
                controls={
                    <MapControls
                        hasMap={HAS_WEBGL2}
                        isFlat={isFlat}
                        onFlatChange={handleFlatChange}
                        isHidden={isHidden}
                        onHiddenChange={handleHiddenChange}
                        hideButtonRef={hideButtonRef}
                    />
                }
                time={
                    // Without a map there is nothing a moment of the past could be shown on.
                    HAS_WEBGL2 ? (
                        <TimeSection
                            readNowMs={getServerNowMs}
                            legend={<VehicleLegend hiddenModes={hiddenModes} onModeToggle={handleModeToggle} />}
                            trail={
                                <TrailControl
                                    seconds={trailSeconds}
                                    maxSeconds={PROJECT_SETTINGS.trail.seconds}
                                    onChange={handleTrailSecondsChange}
                                />
                            }
                            trackRef={trackRef}
                        />
                    ) : null
                }
                attribution={<Attribution />}
            />
        </main>
    );
};
