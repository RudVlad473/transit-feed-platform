import { useEffect, useState } from "react";
import { useVehicleStream } from "@/entities/vehicle";
import { type ClientConfigResult, loadClientConfig } from "@/shared/api";
import { VehicleMap } from "./vehicle-map";
import { VehicleTable } from "./vehicle-table";

export function LiveVehiclesPage() {
    const live = useVehicleStream();
    const [config, setConfig] = useState<ClientConfigResult | null>(null);

    useEffect(() => {
        let current = true;
        void loadClientConfig().then((result) => {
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
            {/* Hidden until it has keyboard focus, then the first thing on the page. */}
            <a
                className="absolute -top-16 left-2 z-10 bg-surface px-4 py-2 text-link focus:top-2"
                href="#vehicle-table"
            >
                Skip to the vehicle table
            </a>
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
                        <p role="alert">
                            The map is unavailable: {config.reason}. The table below still lists the vehicles.
                        </p>
                    )}
                </section>
                <section aria-label="Vehicle table">
                    <VehicleTable vehicles={live.vehicles} />
                </section>
            </main>
        </>
    );
}
