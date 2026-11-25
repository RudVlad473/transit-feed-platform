import { useEffect, useState } from "react";
import { type ClientConfigResult, loadClientConfig } from "./config/loadClientConfig";
import { VehicleMap } from "./map/VehicleMap";
import { useVehicleStream } from "./stream/useVehicleStream";
import { VehicleTable } from "./table/VehicleTable";

export function App() {
  const vehicles = useVehicleStream();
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
            <VehicleMap styleUrl={config.config.mapStyleUrl} vehicles={vehicles} />
          ) : (
            <p role="alert">The map is unavailable: {config.reason}. The table below still lists the vehicles.</p>
          )}
        </section>
        <section aria-label="Vehicle table">
          <VehicleTable vehicles={vehicles} />
        </section>
      </main>
    </>
  );
}
