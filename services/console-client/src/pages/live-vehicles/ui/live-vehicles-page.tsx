import { useEffect, useState } from "react";
import { useVehicleStream } from "@/entities/vehicle";
import { type ClientConfigResult, loadClientConfig } from "@/shared/api/load-client-config";
import { VehicleMap } from "@/widgets/vehicle-map";
import { VehicleTable } from "@/widgets/vehicle-table";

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
      <a className="skip-link" href="#vehicle-table">
        Skip to the vehicle table
      </a>
      <header>
        <h1>HSL live vehicles</h1>
      </header>
      <main>
        <section className="map-region" aria-label="Vehicle map">
          {config === null ? (
            <p>Loading the map configuration</p>
          ) : config.ok ? (
            <VehicleMap styleUrl={config.config.mapStyleUrl} live={live} />
          ) : (
            <p role="alert">The map is unavailable: {config.reason}. The table below still lists the vehicles.</p>
          )}
        </section>
        <section aria-label="Vehicle table">
          <VehicleTable vehicles={live.vehicles} />
        </section>
      </main>
    </>
  );
}
