import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { useServerClockSync } from "../api/use-server-clock-sync";
import { FeedStatus } from "./feed-status";
import { LatencyMeter } from "./latency-meter";
import { StalenessBanner } from "./staleness-banner";
import { VehicleMap } from "./vehicle-map";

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
                    <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} />

                    <StalenessBanner />
                </section>
            </main>
        </>
    );
};
