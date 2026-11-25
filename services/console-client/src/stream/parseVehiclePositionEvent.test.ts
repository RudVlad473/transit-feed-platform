import { describe, expect, it } from "vitest";
import schema from "../../../../contracts/vehicle-position-event.schema.json";
import { parseVehiclePositionEvent } from "./parseVehiclePositionEvent";

// The oracle is the schema file: required fields, closed properties and the direction values are
// read from it, not copied from the parser.
const validMessage = {
  operator_id: "0055",
  vehicle_number: "01216",
  mode: "tram",
  route_id: "1007",
  designation: "7",
  direction: 1,
  latitude: 60.1699,
  longitude: 24.9384,
  heading_degrees: 90,
  speed_ms: 8.5,
  delay_seconds: -57,
  event_time: "2026-11-25T10:00:00Z",
  ingest_time: "2026-11-25T10:00:01.250Z",
};

function parseWith(overrides: Record<string, unknown>) {
  return parseVehiclePositionEvent(JSON.stringify({ ...validMessage, ...overrides }));
}

function rejectionReason(text: string): string {
  const result = parseVehiclePositionEvent(text);
  if (result.ok) {
    throw new Error(`expected a rejection, got an accepted message for: ${text}`);
  }
  return result.reason;
}

describe("parseVehiclePositionEvent accepts", () => {
  it("a message with every field and returns it unchanged", () => {
    const result = parseVehiclePositionEvent(JSON.stringify(validMessage));

    expect(result).toEqual({ ok: true, message: validMessage });
  });

  it("a message with only the required fields", () => {
    const minimal = Object.fromEntries(
      schema.required.map((name) => [name, validMessage[name as keyof typeof validMessage]]),
    );

    const result = parseVehiclePositionEvent(JSON.stringify(minimal));

    expect(result).toEqual({ ok: true, message: minimal });
  });

  it("a null delay as null, and a delay of 0 as 0", () => {
    const unknown = parseWith({ delay_seconds: null });
    const onTime = parseWith({ delay_seconds: 0 });

    expect(unknown.ok && unknown.message.delay_seconds).toBeNull();
    expect(onTime.ok && onTime.message.delay_seconds).toBe(0);
  });

  it.each([0, 1])("direction %i", (direction) => {
    expect(parseWith({ direction }).ok).toBe(true);
  });

  it.each([
    ["latitude", 90],
    ["latitude", -90],
    ["longitude", 180],
    ["longitude", -180],
  ])("%s exactly at the bound %d", (field, value) => {
    expect(parseWith({ [field]: value }).ok).toBe(true);
  });
});

describe("parseVehiclePositionEvent rejects", () => {
  it("text that is not JSON, naming it", () => {
    expect(rejectionReason("{not json")).toContain("not valid JSON");
  });

  it.each(["[]", "null", '"text"', "7"])("JSON that is not an object: %s", (text) => {
    expect(parseVehiclePositionEvent(text).ok).toBe(false);
  });

  it("a message with an unknown extra property, naming the property", () => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, probe_field: 1 }))).toContain(
      "probe_field",
    );
  });

  it.each(schema.required)("a message missing the required field %s, naming it", (field) => {
    const { [field as keyof typeof validMessage]: _removed, ...rest } = validMessage;

    expect(rejectionReason(JSON.stringify(rest))).toContain(field);
  });

  it("latitude given as a string, naming latitude", () => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, latitude: "60.17" }))).toContain(
      "/latitude",
    );
  });

  it.each([
    ["latitude", 90.0001],
    ["latitude", -90.0001],
    ["longitude", 180.0001],
    ["longitude", -180.0001],
  ])("%s one step past the bound %d", (field, value) => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, [field]: value }))).toContain(
      `/${field}`,
    );
  });

  it.each([2, -1, 0.5, "1"])("direction %j, naming direction", (direction) => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, direction }))).toContain("/direction");
  });

  it("an empty operator_id, naming operator_id", () => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, operator_id: "" }))).toContain(
      "/operator_id",
    );
  });

  it("a delay that is a string or a fraction, naming delay_seconds", () => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, delay_seconds: "late" }))).toContain(
      "/delay_seconds",
    );
    expect(rejectionReason(JSON.stringify({ ...validMessage, delay_seconds: 1.5 }))).toContain(
      "/delay_seconds",
    );
  });

  it.each(["event_time", "ingest_time"])("%s that is not a date, naming the field", (field) => {
    expect(rejectionReason(JSON.stringify({ ...validMessage, [field]: "yesterday-ish" }))).toContain(
      field,
    );
  });

  it("an event_time with a month 13, which has the date shape and is not a date", () => {
    expect(
      rejectionReason(JSON.stringify({ ...validMessage, event_time: "2026-13-45T10:00:00Z" })),
    ).toContain("event_time");
  });
});
