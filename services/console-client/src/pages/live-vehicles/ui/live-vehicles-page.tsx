import { useVehicleStream } from "@/entities/vehicle";
import { PROJECT_SETTINGS } from "@/shared/config";

import { VehicleMap } from "./vehicle-map";

export const LiveVehiclesPage = () => {
    const live = useVehicleStream();

    return (
        <>
            <header className="px-4">
                <h1 className="my-5 text-3xl font-bold">HSL live vehicles</h1>
            </header>

            <main className="px-4">
                <section className="relative h-map min-h-80" aria-label="Vehicle map">
                    <VehicleMap styleUrl={PROJECT_SETTINGS.map.style_url} live={live} />
                </section>
            </main>
        </>
    );
};
