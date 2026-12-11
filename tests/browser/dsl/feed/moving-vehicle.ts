import { createPositionReport, type ScenarioMessage, type Vehicle } from "../../drivers/feed/publish-scenario";

// One degree of latitude is about 111 km, so a step a second is about 6 m/s.
const STEP_DEGREES = 0.00005;

/**
 * A Vehicle moving north that reports once a second: `seconds` + 1 reports, published a second apart, whose
 * Event times run from `seconds` before the publish start up to the start.
 */
export const createReportsEverySecond = (vehicle: Vehicle, seconds: number): ScenarioMessage[] =>
    Array.from({ length: seconds + 1 }, (_, second) =>
        createPositionReport(
            `moving-${String(second)}`,
            vehicle,
            seconds - second,
            60.17 + second * STEP_DEGREES,
            24.946,
            1,
        ),
    );
