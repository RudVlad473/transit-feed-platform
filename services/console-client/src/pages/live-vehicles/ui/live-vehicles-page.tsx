import { useEffect, useState } from "react";

import { useVehicleStream } from "@/entities/vehicle";
import { type ClientConfigResult, fetchClientConfig } from "@/shared/api";

import { VehicleMap } from "./vehicle-map";

export const LiveVehiclesPage = () => {
    const live = useVehicleStream();
    const [config, setConfig] = useState<ClientConfigResult | null>(null);

    useEffect(() => {
        let current = true;
        void fetchClientConfig().then((result) => {
            if (current) {
                setConfig(result);
            }
        });
        return () => {
            current = false;
        };
    }, []);

    return (
        <>
            <header className="px-4">
                <h1 className="my-5 text-3xl font-bold">HSL live vehicles</h1>
            </header>

            <main className="px-4">
                <section className="relative h-map min-h-80" aria-label="Vehicle map">
                    {config === null ? (
                        <p>Loading the map configuration</p>
                    ) : config.ok ? (
                        <VehicleMap styleUrl={config.config.mapStyleUrl} live={live} />
                    ) : (
                        <p role="alert">The map is unavailable: {config.reason}.</p>
                    )}
                </section>
            </main>
        </>
    );
};
