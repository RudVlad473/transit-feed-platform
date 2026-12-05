import { execFile } from "node:child_process";
import { randomInt } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { type TestInfo } from "@playwright/test";

// The browser tests' side of the feed emulator. The types are the part of
// contracts/scenario.schema.json that these tests write; the publisher validates the whole format.
export type Vehicle = {
  operator_id: string;
  vehicle_number: string;
  mode: "bus" | "tram" | "train" | "metro" | "ferry";
};

export type ScenarioMessage =
  | {
      kind: "position_report";
      id: string;
      vehicle: Vehicle;
      event_seconds_before_start: number;
      latitude: number;
      longitude: number;
    }
  | { kind: "repeat"; repeats: string }
  | { kind: "raw"; vehicle: Vehicle; payload: string };

export type Scenario = { messages: ScenarioMessage[] };

const PUBLISHER = fileURLToPath(new URL("../../scripts/feed/publish_scenario.py", import.meta.url));
// Stops a hung command; no result depends on it.
const HANG_LIMIT_MS = 120_000;

const run = promisify(execFile);

// Operator 9000 is the test range. A report stays in the event log and the backlog after its run,
// so each run takes vehicle numbers of its own. Number 00000 is the cluster's warm-up.
export function createFreshVehicles(count: number): Vehicle[] {
  const numbers = new Set<number>();
  while (numbers.size < count) {
    numbers.add(randomInt(1, 100_000));
  }
  return [...numbers].map((number) => ({
    operator_id: "9000",
    vehicle_number: String(number).padStart(5, "0"),
    mode: "bus",
  }));
}

/** The identity as the event log's key and the map's trail key write it. */
export const getVehicleKey = (vehicle: Vehicle): string => `${vehicle.operator_id}/${vehicle.vehicle_number}`;

export function createPositionReport(
  id: string,
  vehicle: Vehicle,
  secondsBeforeStart: number,
  latitude: number,
  longitude: number,
): ScenarioMessage {
  return {
    kind: "position_report",
    id,
    vehicle,
    event_seconds_before_start: secondsBeforeStart,
    latitude,
    longitude,
  };
}

// Two reports that join into a trail. Published last: the topic has one partition and one consumer,
// so once this vehicle's trail is on the map, every message published before it has been processed.
export function createSentinelReports(vehicle: Vehicle): ScenarioMessage[] {
  return [
    createPositionReport("sentinel-1", vehicle, 2, 60.17, 24.946),
    createPositionReport("sentinel-2", vehicle, 0, 60.17045, 24.946),
  ];
}

/** Publishes to the test broker, so it needs test mode (scripts/cluster/test_mode/run_stack_tests.fish). */
export async function publishScenario(testInfo: TestInfo, scenario: Scenario): Promise<void> {
  const path = testInfo.outputPath("scenario.json");
  await mkdir(testInfo.outputDir, { recursive: true });
  await writeFile(path, JSON.stringify(scenario, null, 2));
  await run("uv", ["run", "--script", PUBLISHER, path], { timeout: HANG_LIMIT_MS });
}
