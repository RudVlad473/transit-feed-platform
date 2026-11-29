import { isNil } from "es-toolkit";
import type { VehiclePositionEvent } from "@/shared/api";

const COLUMNS = ["Vehicle", "Mode", "Route", "Latitude", "Longitude", "Delay (seconds)", "Event time"] as const;

const CELL = "border border-border px-2 py-1 text-left";

// Absence is shown as the word, never as 0: a Delay of 0 is a valid on-time value.
function orUnknown(value: string | number | null | undefined): string {
    return isNil(value) ? "unknown" : String(value);
}

export function VehicleTable({ vehicles }: { readonly vehicles: readonly VehiclePositionEvent[] }) {
    return (
        <table id="vehicle-table" className="my-4 w-full border-collapse">
            <caption className="py-2 text-left font-bold">Live vehicles</caption>
            <thead>
                <tr>
                    {COLUMNS.map((name) => (
                        <th key={name} scope="col" className={CELL}>
                            {name}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {vehicles.length === 0 ? (
                    <tr>
                        <td colSpan={COLUMNS.length} className={CELL}>
                            No vehicles received yet
                        </td>
                    </tr>
                ) : (
                    vehicles.map((vehicle) => {
                        const key = `${vehicle.operator_id}/${vehicle.vehicle_number}`;
                        return (
                            <tr key={key}>
                                <th scope="row" className={CELL}>
                                    {key}
                                </th>
                                <td className={CELL}>{vehicle.mode}</td>
                                <td className={CELL}>{orUnknown(vehicle.designation)}</td>
                                <td className={CELL}>{vehicle.latitude}</td>
                                <td className={CELL}>{vehicle.longitude}</td>
                                <td className={CELL}>{orUnknown(vehicle.delay_seconds)}</td>
                                <td className={CELL}>{vehicle.event_time}</td>
                            </tr>
                        );
                    })
                )}
            </tbody>
        </table>
    );
}
