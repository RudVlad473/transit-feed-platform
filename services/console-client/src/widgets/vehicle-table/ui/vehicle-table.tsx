import type { VehiclePositionEvent } from "@/shared/api/vehicle-position-event";

const COLUMNS = [
  "Vehicle",
  "Mode",
  "Route",
  "Latitude",
  "Longitude",
  "Delay (seconds)",
  "Event time",
] as const;

// Absence is shown as the word, never as 0: a Delay of 0 is a valid on-time value.
function orUnknown(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "unknown" : String(value);
}

export function VehicleTable({ vehicles }: { readonly vehicles: readonly VehiclePositionEvent[] }) {
  return (
    <table id="vehicle-table">
      <caption>Live vehicles</caption>
      <thead>
        <tr>
          {COLUMNS.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {vehicles.length === 0 ? (
          <tr>
            <td colSpan={COLUMNS.length}>No vehicles received yet</td>
          </tr>
        ) : (
          vehicles.map((vehicle) => {
            const key = `${vehicle.operator_id}/${vehicle.vehicle_number}`;
            return (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{vehicle.mode}</td>
                <td>{orUnknown(vehicle.designation)}</td>
                <td>{vehicle.latitude}</td>
                <td>{vehicle.longitude}</td>
                <td>{orUnknown(vehicle.delay_seconds)}</td>
                <td>{vehicle.event_time}</td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}
