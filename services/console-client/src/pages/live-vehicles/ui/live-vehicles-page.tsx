import { useState } from "react";

import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { DEBUG_REQUESTED } from "../debug/debug-flag";
import { DebugReadout } from "../debug/debug-readout";
import { ConnectedStalenessBanner } from "../feed-health/connected-staleness-banner";
import { LiveButton } from "../history-cursor/live-button";
import { StepButtons } from "../history-cursor/step-buttons";
import { useRecordingHistory } from "../history-cursor/use-recording-history";
import { useSnapshotLookup } from "../history-cursor/use-snapshot-lookup";
import { getServerNowMs } from "../latency/server-clock-store";
import { useServerClockSync } from "../latency/use-server-clock-sync";
import { isWebgl2Supported } from "../map/is-webgl2-supported";
import { VehicleMap } from "../map/vehicle-map";
import { Attribution } from "./attribution";
import { ConnectedStatusSection } from "./connected-status-section";
import { MapErrorBoundary } from "./map-error-boundary";
import { MapUnavailable } from "./map-unavailable";
import { PageOverlay } from "./page-overlay";
import { TrailControl } from "./trail-control";
import { VehicleLegend } from "./vehicle-legend";

const HAS_WEBGL2 = isWebgl2Supported();

const handleLiveShown = () => null;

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

    return (
        // The dynamic height, so that a phone's address bar does not cover what stands at the bottom.
        <main className="relative h-dvh overflow-hidden">
            <section className="absolute inset-0" aria-label="Vehicle map">
                {HAS_WEBGL2 ? (
                    <MapErrorBoundary>
                        <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} trailSeconds={trailSeconds} />
                    </MapErrorBoundary>
                ) : (
                    <MapUnavailable />
                )}
            </section>

            <PageOverlay
                status={
                    <>
                        <ConnectedStatusSection />

                        {DEBUG_REQUESTED ? <DebugReadout /> : null}
                    </>
                }
                notice={<ConnectedStalenessBanner />}
                time={
                    // Without a map there is nothing a moment of the past could be shown on.
                    HAS_WEBGL2 ? (
                        <>
                            <VehicleLegend />

                            <TrailControl
                                seconds={trailSeconds}
                                maxSeconds={PROJECT_SETTINGS.trail.seconds}
                                onChange={handleTrailSecondsChange}
                            />

                            <StepButtons readNowMs={getServerNowMs} onLiveReached={handleLiveShown} />

                            <LiveButton onReturned={handleLiveShown} />
                        </>
                    ) : null
                }
                attribution={<Attribution />}
            />
        </main>
    );
};
