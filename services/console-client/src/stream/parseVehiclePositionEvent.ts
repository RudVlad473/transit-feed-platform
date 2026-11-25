import { Ajv2020, type ErrorObject } from "ajv/dist/2020.js";
import schema from "../../../../contracts/vehicle-position-event.schema.json";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";

export type ParseResult =
  | { readonly ok: true; readonly message: VehiclePositionEvent }
  | { readonly ok: false; readonly reason: string };

// validateFormats is false because the "format" keyword needs ajv-formats, which is not in the
// package list approved in plan 01-01. The two date-time fields are checked below instead.
const ajv = new Ajv2020({ strict: true, validateFormats: false, allowUnionTypes: true });
const validate = ajv.compile<VehiclePositionEvent>(schema);

const RFC_3339_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function describeError(error: ErrorObject): string {
  const where = error.instancePath === "" ? "/" : error.instancePath;
  const detail =
    error.keyword === "additionalProperties" ? ` (${String(error.params["additionalProperty"])})` : "";
  return `${where}: ${error.message ?? error.keyword}${detail}`;
}

function isInstant(value: string): boolean {
  return RFC_3339_INSTANT.test(value) && !Number.isNaN(Date.parse(value));
}

export function parseVehiclePositionEvent(text: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { ok: false, reason: `message is not valid JSON: ${error.message}` };
    }
    throw error;
  }

  if (!validate(value)) {
    const first = validate.errors?.[0];
    return { ok: false, reason: first === undefined ? "schema validation failed" : describeError(first) };
  }

  for (const field of ["event_time", "ingest_time"] as const) {
    if (!isInstant(value[field])) {
      return { ok: false, reason: `/${field}: must be an RFC 3339 date-time` };
    }
  }

  return { ok: true, message: value };
}
