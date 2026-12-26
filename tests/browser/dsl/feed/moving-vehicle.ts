import { createPositionReport, type ScenarioMessage, type Vehicle } from "../../drivers/feed/publish-scenario";

// One degree of latitude is about 111 km, so a step a second is about 6 m/s.
const STEP_DEGREES = 0.00005;

/*
 * A Vehicle that was about 40 s ago near 60.17 and is now about 220 m north of there. The moment 10 s before a step
 * lies between the two pairs of reports.
 */
export const createMovedVehicleReports = (vehicle: Vehicle): ScenarioMessage[] => [
    createPositionReport("earlier-1", vehicle, 40, 60.17, 24.946),
    createPositionReport("earlier-2", vehicle, 36, 60.1704, 24.946),
    createPositionReport("later-1", vehicle, 4, 60.172, 24.946),
    createPositionReport("later-2", vehicle, 0, 60.1724, 24.946),
];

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
