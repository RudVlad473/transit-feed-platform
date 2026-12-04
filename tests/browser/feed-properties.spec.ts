import { expect, test, type Page, type TestInfo } from "@playwright/test";
import fc from "fast-check";

import { readEndOffset, readKeys } from "./event-log";
import { openConsole, readMapTrails, type DrawnTrail } from "./map-trails";
import {
  createFreshVehicles,
  createPositionReport,
  getVehicleKey,
  publishScenario,
  type ScenarioMessage,
  type Vehicle,
} from "./publish-scenario";
import { createMessages, removeRepeats, scenarioArbitrary, type GeneratedScenario } from "./scenario-arbitrary";

// @emulator: needs test mode, where the ingest reads the test broker (scripts/cluster/run_stack_tests.fish).
// A retry would draw a new seed and could hide a failure.
test.describe.configure({ retries: 0 });

// Few, because each run is a round trip through the whole stack (D-04).
const RUNS = 5;
const PROPERTY_TIMEOUT_MS = 600_000;
const SENTINEL_TIMEOUT_MS = 60_000;

// Every test prints its seed. FAST_CHECK_SEED draws the same scenarios again; the vehicle numbers are new.
async function checkGeneratedScenarios(property: (scenario: GeneratedScenario) => Promise<void>): Promise<void> {
  const seed = Number(process.env.FAST_CHECK_SEED ?? Date.now() % 2 ** 31);
  if (!Number.isInteger(seed)) {
    throw new Error(`FAST_CHECK_SEED is not an integer: ${process.env.FAST_CHECK_SEED}`);
  }
  console.log(`fast-check seed ${seed}; replay with FAST_CHECK_SEED=${seed}`);
  await fc.assert(fc.asyncProperty(scenarioArbitrary, property), { seed, numRuns: RUNS, endOnFailure: true });
}

// Publishes the messages and then a two-report sentinel, and returns the map's trails once the sentinel's
// is among them: one partition and one consumer, so everything published before it has been processed.
// The sentinel is found by a longitude of its own and not by its key, so that a defect in the page's keys
// reaches the assertion about them instead of ending in this wait.
async function publishAndReadTrails(
  page: Page,
  testInfo: TestInfo,
  messages: ScenarioMessage[],
  sentinel: Vehicle,
): Promise<DrawnTrail[]> {
  const longitude = 24.95 + Number(sentinel.vehicle_number) * 1e-7;
  await publishScenario(testInfo, {
    messages: [
      ...messages,
      createPositionReport("sentinel-1", sentinel, 2, 60.17, longitude),
      createPositionReport("sentinel-2", sentinel, 0, 60.17045, longitude),
    ],
  });
  let trails: DrawnTrail[] = [];
  await expect
    .poll(
      async () => {
        trails = (await readMapTrails(page)) ?? [];
        return trails.some((trail) => trail.path.some(([drawn]) => Math.abs(drawn - longitude) < 1e-9));
      },
      { message: `the sentinel's trail at longitude ${longitude} on the map`, timeout: SENTINEL_TIMEOUT_MS },
    )
    .toBe(true);
  return trails;
}

// The assertions inside a property are hard ones: fast-check sees a failure only when it throws.
test("@emulator generated scenarios keep every copy on the event log", async ({ page }, testInfo) => {
  test.setTimeout(PROPERTY_TIMEOUT_MS);
  await openConsole(page);

  await checkGeneratedScenarios(async ({ movements, sends }) => {
    const [sentinel, ...vehicles] = createFreshVehicles(movements + 1) as [Vehicle, ...Vehicle[]];
    const start = await readEndOffset();

    await publishAndReadTrails(page, testInfo, createMessages(sends, vehicles), sentinel);

    const keys = await readKeys(start, await readEndOffset());
    for (const [movement, vehicle] of vehicles.entries()) {
      const key = getVehicleKey(vehicle);
      expect(
        keys.filter((logged) => logged === key),
        `log records of ${key}`,
      ).toHaveLength(sends.filter((send) => send.movement === movement).length);
    }
  });
});

test("@emulator generated scenarios give one trail per identity on the map", async ({ page }, testInfo) => {
  test.setTimeout(PROPERTY_TIMEOUT_MS);
  await openConsole(page);

  await checkGeneratedScenarios(async ({ movements, sends }) => {
    const [sentinel, ...vehicles] = createFreshVehicles(movements + 1) as [Vehicle, ...Vehicle[]];
    const identities = vehicles.map(getVehicleKey).sort();

    const trails = await publishAndReadTrails(page, testInfo, createMessages(sends, vehicles), sentinel);

    const drawn = trails.map((trail) => trail.key).filter((key) => identities.includes(key));
    expect(drawn.sort(), "trail keys of the run's identities").toEqual(identities);
  });
});

test("@emulator a generated movement gives the same trail with and without repeats", async ({ page }, testInfo) => {
  test.setTimeout(PROPERTY_TIMEOUT_MS);
  await openConsole(page);

  await checkGeneratedScenarios(async ({ movements, sends }) => {
    const [sentinel, ...vehicles] = createFreshVehicles(2 * movements + 1) as [Vehicle, ...Vehicle[]];
    const plain = vehicles.slice(0, movements);
    const repeated = vehicles.slice(movements);
    const messages = [...createMessages(removeRepeats(sends), plain), ...createMessages(sends, repeated)];

    const trails = await publishAndReadTrails(page, testInfo, messages, sentinel);

    const getRuns = (vehicle: Vehicle) =>
      trails
        .filter((trail) => trail.key === getVehicleKey(vehicle))
        .map(({ path, eventSeconds }) => ({ path, eventSeconds }));
    for (const [movement, vehicle] of plain.entries()) {
      const withRepeats = repeated[movement] as Vehicle;
      const without = getRuns(vehicle);
      expect(without, `trails of ${getVehicleKey(vehicle)}, sent without repeats`).toHaveLength(1);
      expect(getRuns(withRepeats), `trails of ${getVehicleKey(withRepeats)}, sent with repeats`).toEqual(without);
    }
  });
});
