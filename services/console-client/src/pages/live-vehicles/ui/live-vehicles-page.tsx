import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { ConnectedStalenessBanner } from "../feed-health/connected-staleness-banner";
import { FeedStatus } from "../feed-health/feed-status";
import { StepButtons } from "../history-cursor/step-buttons";
import { useRecordingHistory } from "../history-cursor/use-recording-history";
import { useSnapshotLookup } from "../history-cursor/use-snapshot-lookup";
import { LatencyMeter } from "../latency/latency-meter";
import { useServerClockSync } from "../latency/use-server-clock-sync";
import { isWebgl2Supported } from "../map/is-webgl2-supported";
import { VehicleMap } from "../map/vehicle-map";
import { MapUnavailable } from "./map-unavailable";

const HAS_WEBGL2 = isWebgl2Supported();

export const LiveVehiclesPage = () => {
    useVehicleStream();
    useServerClockSync();
    useRecordingHistory();
    useSnapshotLookup();

    return (
        <>
            <header className="flex flex-wrap items-baseline gap-x-4 px-4">
                <h1 className="my-5 text-page-title font-page-bold">HSL live vehicles</h1>

                <FeedStatus />

                <LatencyMeter />

                {/* The design's light text and white focus ring need its dark canvas under them. */}
                <div className="mb-2 w-full rounded-panel bg-canvas p-2 font-serif text-body">
                    <StepButtons />
                </div>
            </header>

            <main className="px-4">
                <section className="relative h-page-map min-h-80" aria-label="Vehicle map">
                    {HAS_WEBGL2 ? <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} /> : <MapUnavailable />}

                    <ConnectedStalenessBanner />
                </section>
            </main>
        </>
    );
};
