import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { useServerClockSync } from "../api/use-server-clock-sync";
import { FeedStatus } from "../feed-health/feed-status";
import { StalenessBanner } from "../feed-health/staleness-banner";
import { supportsWebgl2 } from "../lib/supports-webgl2";
import { LatencyMeter } from "./latency-meter";
import { MapUnavailable } from "./map-unavailable";
import { VehicleMap } from "./vehicle-map";

const HAS_WEBGL2 = supportsWebgl2();

export const LiveVehiclesPage = () => {
    useVehicleStream();
    useServerClockSync();

    return (
        <>
            <header className="flex flex-wrap items-baseline gap-x-4 px-4">
                <h1 className="my-5 text-3xl font-bold">HSL live vehicles</h1>

                <FeedStatus />

                <LatencyMeter />
            </header>

            <main className="px-4">
                <section className="relative h-map min-h-80" aria-label="Vehicle map">
                    {HAS_WEBGL2 ? <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} /> : <MapUnavailable />}

                    <StalenessBanner />
                </section>
            </main>
        </>
    );
};
