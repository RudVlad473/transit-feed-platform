import { isNil } from "es-toolkit";
import fc from "fast-check";

import { createPositionReport, getVehicleKey, type ScenarioMessage, type Vehicle } from "../drivers/publish-scenario";

/*
 * Generated scenarios: one to three movements of two to four reports, with repeats. A drawn value holds no
 * identity, so that a replayed seed does not publish under the vehicle numbers of the run it replays.
 */

/** One message in publish order: report `report` of movement `movement`. The second and later time it is a repeat. */
export type Send = { movement: number; report: number };

export type GeneratedScenario = { movements: number; sends: Send[] };

const MAX_MOVEMENTS = 3;
const MIN_REPORTS = 2;
const MAX_REPORTS = 4;
// The fewest reports in which a repeat can be late and still have a newer report after it.
const MIN_REPORTS_FOR_LATE_REPEAT = 3;
const MAX_REPEATS = 2;

// Reports 2 s and about 55 m apart join into one trail (project.toml: at most 10 s and 60 m/s).
const STEP_SECONDS = 2;
const STEP_LATITUDE = 0.0005;
const FIRST_LATITUDE = 60.17;
const FIRST_LONGITUDE = 24.94;
const LONGITUDE_BETWEEN_MOVEMENTS = 0.002;
// Every movement ends this long before the publish start, so a sentinel published after it is newer.
const NEWEST_SECONDS_BEFORE_START = 4;

type DrawnMovement = {
    /** Per report: for each repeat, the report it is sent after. Its own index means directly after it. */
    repeatsAfter: number[][];
    /** Per report: where the report and what is sent after it fall among the other movements' messages. */
    priorities: number[];
};

const createMovementArbitrary = (reports: number): fc.Arbitrary<DrawnMovement> =>
    fc.record({
        repeatsAfter: fc.tuple(
            ...Array.from({ length: reports }, (_, report) =>
                fc.array(fc.integer({ min: report, max: reports - 1 }), { maxLength: MAX_REPEATS }),
            ),
        ),
        priorities: fc.array(fc.nat(99), { minLength: reports, maxLength: reports }),
    });

const createMovementsArbitrary = (minReports: number): fc.Arbitrary<DrawnMovement> =>
    fc.oneof(
        ...Array.from({ length: MAX_REPORTS - minReports + 1 }, (_, extra) =>
            createMovementArbitrary(minReports + extra),
        ),
    );

type ForcedRepeat = { movement: number; report: number; after: number };

/*
 * The two repeats every scenario holds. One is sent directly after its report. The other, in the first
 * movement, is sent after a later report that is not the last, so a newer report still follows it.
 */
const chooseForcedRepeats = (movements: DrawnMovement[], picks: [number, number, number, number]): ForcedRepeat[] => {
    const [movementPick, reportPick, latePick, afterPick] = picks;
    const reportsOfFirst = movements[0]?.priorities.length ?? MIN_REPORTS_FOR_LATE_REPEAT;
    const late = latePick % (reportsOfFirst - 2);
    const after = late + 1 + (afterPick % (reportsOfFirst - 2 - late));
    const movement = movementPick % movements.length;
    const report = reportPick % (movements[movement]?.priorities.length ?? MIN_REPORTS);
    return [
        { movement: 0, report: late, after },
        { movement, report, after: report },
    ];
};

// A report and everything sent after it, before the movement's next report: its own repeats first.
const createBlocks = (drawn: DrawnMovement, movement: number, forced: ForcedRepeat[]): Send[][] => {
    const blocks: Send[][] = drawn.priorities.map((_, report) => [{ movement, report }]);
    for (const [report, drawnAfter] of drawn.repeatsAfter.entries()) {
        const forcedAfter = forced
            .filter((repeat) => repeat.movement === movement && repeat.report === report)
            .map((repeat) => repeat.after);
        for (const after of [...forcedAfter, ...drawnAfter.slice(0, MAX_REPEATS - forcedAfter.length)]) {
            const block = blocks[after];
            if (isNil(block)) {
                throw new Error(`no block after report ${String(after)} of movement ${String(movement)}`);
            }
            if (after === report) {
                block.splice(1, 0, { movement, report });
            } else {
                block.push({ movement, report });
            }
        }
    }
    return blocks;
};

// Merges the movements' blocks by priority, each movement's own blocks staying in their order.
const createSends = (movements: DrawnMovement[], forced: ForcedRepeat[]): Send[] => {
    const queues = movements.map((drawn, movement) =>
        createBlocks(drawn, movement, forced).map((sends, report) => ({
            sends,
            priority: drawn.priorities[report] ?? 0,
        })),
    );
    const sends: Send[] = [];
    while (queues.some((queue) => queue.length > 0)) {
        const next = queues
            .filter((queue) => queue.length > 0)
            .reduce((best, queue) => ((queue[0]?.priority ?? 0) < (best[0]?.priority ?? 0) ? queue : best));
        sends.push(...(next.shift()?.sends ?? []));
    }
    return sends;
};

export const scenarioArbitrary: fc.Arbitrary<GeneratedScenario> = fc
    .record({
        first: createMovementsArbitrary(MIN_REPORTS_FOR_LATE_REPEAT),
        others: fc.array(createMovementsArbitrary(MIN_REPORTS), { maxLength: MAX_MOVEMENTS - 1 }),
        picks: fc.tuple(fc.nat(99), fc.nat(99), fc.nat(99), fc.nat(99)),
    })
    .map(({ first, others, picks }) => {
        const movements = [first, ...others];
        return { movements: movements.length, sends: createSends(movements, chooseForcedRepeats(movements, picks)) };
    });

/** The sends without the repeats: each report once, where it was first sent. */
export const removeRepeats = (sends: Send[]): Send[] =>
    sends.filter(
        (send, index) =>
            sends.findIndex((other) => other.movement === send.movement && other.report === send.report) === index,
    );

/** The scenario's messages, movement `n` published as `vehicles[n]`. */
export const createMessages = (sends: Send[], vehicles: Vehicle[]): ScenarioMessage[] => {
    const reportCounts = vehicles.map(
        (_, movement) => new Set(sends.filter((send) => send.movement === movement).map((send) => send.report)).size,
    );
    const sent = new Set<string>();
    return sends.map(({ movement, report }) => {
        const vehicle = vehicles[movement];
        if (isNil(vehicle)) {
            throw new Error(`no vehicle for movement ${String(movement)}`);
        }
        const id = `${getVehicleKey(vehicle)}-${String(report)}`;
        if (sent.has(id)) {
            return { kind: "repeat", repeats: id };
        }
        sent.add(id);
        const reportsAfter = (reportCounts[movement] ?? 0) - 1 - report;
        return createPositionReport(
            id,
            vehicle,
            NEWEST_SECONDS_BEFORE_START + STEP_SECONDS * reportsAfter,
            FIRST_LATITUDE + STEP_LATITUDE * report,
            FIRST_LONGITUDE + LONGITUDE_BETWEEN_MOVEMENTS * movement,
        );
    });
};
