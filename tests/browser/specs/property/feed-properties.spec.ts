import { type TestInfo } from "@playwright/test";
import { isNil } from "es-toolkit";
import fc from "fast-check";

import { type ConsolePage } from "../../drivers/console-page";
import { CLEAN_TOPIC, RAW_TOPIC } from "../../drivers/event-log";
import { type DrawnTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    SENTINEL_WAIT_SECONDS,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { openConsole } from "../../dsl/console";
import { watchLoggedKeys } from "../../dsl/logged-keys";
import { createMessages, removeRepeats, scenarioArbitrary, type GeneratedScenario } from "../../dsl/scenario-arbitrary";
import { expect, test } from "../../fixtures";

// A retry would draw a new seed and could hide a failure.
test.describe.configure({ retries: 0 });

// Few, because each run is a round trip through the whole stack.
const RUNS = 5;
const PROPERTY_TIMEOUT_MS = 600_000;
const SENTINEL_TIMEOUT_MS = 60_000;

// Every test prints its seed. FAST_CHECK_SEED draws the same scenarios again; the vehicle numbers are new.
const checkGeneratedScenarios = async (property: (scenario: GeneratedScenario) => Promise<void>): Promise<void> => {
    const seed = Number(process.env.FAST_CHECK_SEED ?? Date.now() % 2 ** 31);
    if (!Number.isInteger(seed)) {
        throw new Error(`FAST_CHECK_SEED is not an integer: ${String(process.env.FAST_CHECK_SEED)}`);
    }
    console.log(`fast-check seed ${String(seed)}; replay with FAST_CHECK_SEED=${String(seed)}`);
    await fc.assert(fc.asyncProperty(scenarioArbitrary, property), { seed, numRuns: RUNS, endOnFailure: true });
};

/*
 * Publishes the messages and then a two-report sentinel, and returns the map's trails once the sentinel's
 * is among them: one partition and one consumer, so everything published before it has been processed.
 * The sentinel is found by a longitude of its own and not by its key, so that a defect in the page's keys
 * reaches the assertion about them instead of ending in this wait.
 */
const publishAndReadTrails = async (
    consolePage: ConsolePage,
    testInfo: TestInfo,
    messages: ScenarioMessage[],
    sentinel: Vehicle,
): Promise<DrawnTrail[]> => {
    const longitude = 24.95 + Number(sentinel.vehicle_number) * 1e-7;
    await publishScenario(testInfo, {
        messages: [
            ...messages,
            createPositionReport("sentinel-1", sentinel, 2, 60.17, longitude, SENTINEL_WAIT_SECONDS),
            createPositionReport("sentinel-2", sentinel, 0, 60.17045, longitude),
        ],
    });
    let trails: DrawnTrail[] = [];
    await expect
        .poll(
            async () => {
                trails = (await consolePage.readTrails()) ?? [];
                return trails.some((trail) => trail.path.some(([drawn]) => Math.abs(drawn - longitude) < 1e-9));
            },
            {
                message: `the sentinel's trail at longitude ${String(longitude)} on the map`,
                timeout: SENTINEL_TIMEOUT_MS,
            },
        )
        .toBe(true);
    return trails;
};

// The assertions inside a property are hard ones: fast-check sees a failure only when it throws.
test("generated scenarios keep every copy on the raw log and one record per report on the Clean log", async ({
    consolePage,
}, testInfo) => {
    test.setTimeout(PROPERTY_TIMEOUT_MS);
    await openConsole(consolePage);

    await checkGeneratedScenarios(async ({ movements, sends }) => {
        const [sentinel, ...vehicles] = createFreshVehicles(movements + 1) as [Vehicle, ...Vehicle[]];
        const readRawKeys = await watchLoggedKeys(RAW_TOPIC);
        const readCleanKeys = await watchLoggedKeys(CLEAN_TOPIC);

        await publishAndReadTrails(consolePage, testInfo, createMessages(sends, vehicles), sentinel);

        const rawKeys = await readRawKeys();
        const cleanKeys = await readCleanKeys();
        for (const [movement, vehicle] of vehicles.entries()) {
            const key = getVehicleKey(vehicle);
            const ownSends = sends.filter((send) => send.movement === movement);
            expect(
                rawKeys.filter((logged) => logged === key),
                `raw log records of ${key}`,
            ).toHaveLength(ownSends.length);
            expect(
                cleanKeys.filter((logged) => logged === key),
                `Clean log records of ${key}`,
            ).toHaveLength(new Set(ownSends.map((send) => send.report)).size);
        }
    });
});

test("generated scenarios give one trail per identity on the map", async ({ consolePage }, testInfo) => {
    test.setTimeout(PROPERTY_TIMEOUT_MS);
    await openConsole(consolePage);

    await checkGeneratedScenarios(async ({ movements, sends }) => {
        const [sentinel, ...vehicles] = createFreshVehicles(movements + 1) as [Vehicle, ...Vehicle[]];
        const identities = vehicles.map(getVehicleKey).sort();

        const trails = await publishAndReadTrails(consolePage, testInfo, createMessages(sends, vehicles), sentinel);

        const drawn = trails.map((trail) => trail.key).filter((key) => identities.includes(key));
        expect(drawn.sort(), "trail keys of the run's identities").toEqual(identities);
    });
});

test("a generated movement gives the same trail with and without repeats", async ({ consolePage }, testInfo) => {
    test.setTimeout(PROPERTY_TIMEOUT_MS);
    await openConsole(consolePage);

    await checkGeneratedScenarios(async ({ movements, sends }) => {
        const [sentinel, ...vehicles] = createFreshVehicles(2 * movements + 1) as [Vehicle, ...Vehicle[]];
        const plain = vehicles.slice(0, movements);
        const repeated = vehicles.slice(movements);
        const messages = [...createMessages(removeRepeats(sends), plain), ...createMessages(sends, repeated)];

        const trails = await publishAndReadTrails(consolePage, testInfo, messages, sentinel);

        const getRuns = (vehicle: Vehicle) =>
            trails
                .filter((trail) => trail.key === getVehicleKey(vehicle))
                .map(({ path, eventSeconds }) => ({ path, eventSeconds }));
        for (const [movement, vehicle] of plain.entries()) {
            const withRepeats = repeated[movement];
            if (isNil(withRepeats)) {
                throw new Error(`no vehicle with repeats for movement ${String(movement)}`);
            }
            const without = getRuns(vehicle);
            expect(without, `trails of ${getVehicleKey(vehicle)}, sent without repeats`).toHaveLength(1);
            expect(getRuns(withRepeats), `trails of ${getVehicleKey(withRepeats)}, sent with repeats`).toEqual(without);
        }
    });
});
