import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { VehiclePositionEvent } from "@/shared/api";
import { VehicleTable } from "./vehicle-table";

afterEach(cleanup);

function position(overrides: Partial<VehiclePositionEvent> = {}): VehiclePositionEvent {
    return {
        operator_id: "0055",
        vehicle_number: "01216",
        mode: "tram",
        designation: "7",
        latitude: 60.1699,
        longitude: 24.9384,
        delay_seconds: 84,
        event_time: "2026-11-25T10:00:00Z",
        ingest_time: "2026-11-25T10:00:01Z",
        ...overrides,
    };
}

function bodyRows(container: HTMLElement): HTMLTableRowElement[] {
    const table = within(container).getByRole("table");
    const tbody = table.querySelector("tbody");
    if (tbody === null) {
        throw new Error("the table has no tbody");
    }
    return Array.from(tbody.querySelectorAll("tr"));
}

function cellTexts(row: HTMLTableRowElement): string[] {
    return Array.from(row.querySelectorAll("th, td")).map((cell) => cell.textContent ?? "");
}

describe("VehicleTable", () => {
    it("renders one row per vehicle with key, mode, route, position, Delay and event time", () => {
        const { container } = render(
            <VehicleTable
                vehicles={[
                    position(),
                    position({
                        operator_id: "0012",
                        vehicle_number: "00431",
                        mode: "bus",
                        designation: "550",
                        delay_seconds: -57,
                    }),
                ]}
            />,
        );

        const rows = bodyRows(container);

        expect(rows).toHaveLength(2);
        expect(cellTexts(rows[0] as HTMLTableRowElement)).toEqual([
            "0055/01216",
            "tram",
            "7",
            "60.1699",
            "24.9384",
            "84",
            "2026-11-25T10:00:00Z",
        ]);
        expect(cellTexts(rows[1] as HTMLTableRowElement)).toEqual([
            "0012/00431",
            "bus",
            "550",
            "60.1699",
            "24.9384",
            "-57",
            "2026-11-25T10:00:00Z",
        ]);
    });

    it("shows the word unknown for a null Delay and never 0", () => {
        const { container } = render(<VehicleTable vehicles={[position({ delay_seconds: null })]} />);

        const cells = cellTexts(bodyRows(container)[0] as HTMLTableRowElement);

        expect(cells[5]).toBe("unknown");
        expect(cells).not.toContain("0");
    });

    it("shows unknown for a Delay that is absent from the message", () => {
        const { delay_seconds: _omitted, ...withoutDelay } = position();
        const { container } = render(<VehicleTable vehicles={[withoutDelay]} />);

        const cells = cellTexts(bodyRows(container)[0] as HTMLTableRowElement);

        expect(cells[5]).toBe("unknown");
        expect(cells).not.toContain("0");
    });

    it("shows a Delay of 0 as 0, because it is a valid on-time value", () => {
        const { container } = render(<VehicleTable vehicles={[position({ delay_seconds: 0 })]} />);

        expect(cellTexts(bodyRows(container)[0] as HTMLTableRowElement)[5]).toBe("0");
    });

    it("shows unknown for a null route designation", () => {
        const { container } = render(<VehicleTable vehicles={[position({ designation: null })]} />);

        expect(cellTexts(bodyRows(container)[0] as HTMLTableRowElement)[2]).toBe("unknown");
    });

    it("has a caption and column headers with scope col, and a row header per vehicle", () => {
        const { container } = render(<VehicleTable vehicles={[position()]} />);
        const table = within(container).getByRole("table", { name: "Live vehicles" });

        const headers = within(table).getAllByRole("columnheader");
        const rowHeaders = within(table).getAllByRole("rowheader");

        expect(table.querySelector("caption")?.textContent).toBe("Live vehicles");
        expect(headers.map((h) => h.textContent)).toEqual([
            "Vehicle",
            "Mode",
            "Route",
            "Latitude",
            "Longitude",
            "Delay (seconds)",
            "Event time",
        ]);
        expect(headers.every((h) => h.getAttribute("scope") === "col")).toBe(true);
        expect(rowHeaders.map((h) => h.getAttribute("scope"))).toEqual(["row"]);
    });

    it("carries the id vehicle-table so the skip link can target it", () => {
        const { container } = render(<VehicleTable vehicles={[]} />);

        expect(within(container).getByRole("table").id).toBe("vehicle-table");
    });

    it("says in text that no vehicle has arrived when the list is empty", () => {
        const { container } = render(<VehicleTable vehicles={[]} />);

        expect(cellTexts(bodyRows(container)[0] as HTMLTableRowElement)).toEqual(["No vehicles received yet"]);
    });

    it("renders a pushed value as text and not as markup", () => {
        const hostile = '<img src=x onerror="window.pwned=1">';
        const { container } = render(<VehicleTable vehicles={[position({ designation: hostile })]} />);

        expect(container.querySelector("img")).toBeNull();
        expect(cellTexts(bodyRows(container)[0] as HTMLTableRowElement)[2]).toBe(hostile);
    });
});
