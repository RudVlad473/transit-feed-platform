import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { FeedStatus } from "../feed-health/feed-status";
import { StalenessBanner } from "../feed-health/staleness-banner";
import { LatencyMeter } from "../latency/latency-meter";
import { useServerClockSync } from "../latency/use-server-clock-sync";
import { isWebgl2Supported } from "../map/is-webgl2-supported";
import { VehicleMap } from "../map/vehicle-map";
import { MapUnavailable } from "./map-unavailable";

const HAS_WEBGL2 = isWebgl2Supported();

export const LiveVehiclesPage = () => {
    useVehicleStream();
    useServerClockSync();

    return (
        <>
            <header className="flex flex-wrap items-baseline gap-x-4 px-4">
                <h1 className="my-5 text-page-title font-page-bold">HSL live vehicles</h1>

                <FeedStatus />

                <LatencyMeter />
            </header>

            <main className="px-4">
                <section className="relative h-page-map min-h-80" aria-label="Vehicle map">
                    {HAS_WEBGL2 ? <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} /> : <MapUnavailable />}

                    <StalenessBanner />
                </section>
            </main>
        </>
    );
};
