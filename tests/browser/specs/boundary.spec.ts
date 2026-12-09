import {
    CLEAN_TOPIC,
    DLQ_TOPIC,
    RAW_TOPIC,
    readDecodedValues,
    readEndOffset,
    readRecordsWithHeaders,
    STOP_EVENT_TOPIC,
    type DecodedRecord,
} from "../drivers/event-log";
import { findContractFailures, type Frame } from "../drivers/frame-contracts";
import { expect, test } from "../drivers/map-origin";
import { openConsole, readHaltRings, waitForTrail } from "../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../drivers/publish-scenario";

/*
 * The two boundary tests of ADR-tech-0017, each against the real other side in the nonprod cluster:
 * the event schemas (the topics and the registry) and the browser with console-server.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STOP_ID = 1040129;
const NOT_JSON = "this is not json";

/*
 * An Avro long, as the console consumer prints it, is digits and nothing else; a float would read 1.7e12
 * or carry a fraction, and parses to the same number in JavaScript.
 */
const writesInteger = (record: DecodedRecord, field: string): boolean =>
    new RegExp(`"${field}":\\d+[,}]`).test(record.text);

const recordsOf = (records: DecodedRecord[], vehicle: Vehicle): DecodedRecord[] =>
    records.filter(
        ({ value }) => value.operator_id === vehicle.operator_id && value.vehicle_number === vehicle.vehicle_number,
    );

test("boundary: event schemas — the raw, Clean and stop-event records of a scenario decode with their registered schemas", async ({
    page,
}, testInfo) => {
    test.setTimeout(240_000);
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    // The wire's `dl` is negative when the Vehicle is late; the platform's delay_seconds is positive then.
    const late: ScenarioMessage = {
        kind: "position_report",
        id: "late",
        vehicle,
        event_seconds_before_start: 30,
        latitude: 60.17,
        longitude: 24.944,
        raw_delay_seconds: -45,
    };
    const messages: ScenarioMessage[] = [
        late,
        createStopReport(vehicle, "arrival", STOP_ID, 28, 60.17, 24.944),
        createPositionReport("moving-1", vehicle, 24, 60.17005, 24.944),
        createPositionReport("moving-2", vehicle, 18, 60.1701, 24.944),
        createStopReport(vehicle, "departure", STOP_ID, 8, 60.1701, 24.944),
        { kind: "raw", vehicle, payload: NOT_JSON },
        ...createSentinelReports(sentinel),
    ];
    await openConsole(page);
    const topics = [RAW_TOPIC, CLEAN_TOPIC, STOP_EVENT_TOPIC, DLQ_TOPIC];
    const starts = await Promise.all(topics.map((topic) => readEndOffset(topic)));

    await publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(sentinel));

    const ends = await Promise.all(topics.map((topic) => readEndOffset(topic)));
    const [rawEnd, cleanEnd, stopEnd, dlqEnd] = ends as [number, number, number, number];
    const [rawStart, cleanStart, stopStart, dlqStart] = starts as [number, number, number, number];
    const raw = recordsOf(await readDecodedValues(RAW_TOPIC, rawStart, rawEnd), vehicle);
    const clean = recordsOf(await readDecodedValues(CLEAN_TOPIC, cleanStart, cleanEnd), vehicle);
    const stops = recordsOf(await readDecodedValues(STOP_EVENT_TOPIC, stopStart, stopEnd), vehicle);
    const dead = (await readRecordsWithHeaders(DLQ_TOPIC, dlqStart, dlqEnd)).filter(
        (record) => record.key === getVehicleKey(vehicle),
    );

    // The raw log: the three position reports, the malformed message is not on it.
    expect(raw, "raw records of the vehicle").toHaveLength(3);
    expect(raw[0]?.value).toMatchObject({
        operator_id: "9000",
        vehicle_number: vehicle.vehicle_number,
        mode: "bus",
        latitude: 60.17,
        longitude: 24.944,
        delay_seconds: 45,
    });
    // A report with no `dl` has an unknown delay, which is null and never 0.
    expect(
        raw.map((record) => record.value.delay_seconds),
        "delay_seconds of each report",
    ).toEqual([45, null, null]);
    for (const record of raw) {
        expect(writesInteger(record, "event_time"), `event_time of ${record.text}`).toBe(true);
        expect(writesInteger(record, "ingest_time"), `ingest_time of ${record.text}`).toBe(true);
    }

    // The Clean log: the same fields and the version of the rules that cleaned them.
    expect(clean.length, "Clean records of the vehicle").toBeGreaterThanOrEqual(1);
    for (const record of clean) {
        expect(Number.isInteger(record.value.rule_version), `rule_version of ${record.text}`).toBe(true);
        expect(record.value.rule_version, "rule_version").toBeGreaterThanOrEqual(1);
        expect(record.value.operator_id).toBe("9000");
        expect(writesInteger(record, "event_time"), `event_time of ${record.text}`).toBe(true);
        expect(writesInteger(record, "ingest_time"), `ingest_time of ${record.text}`).toBe(true);
    }
    expect(clean[0]?.value).toMatchObject({ latitude: 60.17, longitude: 24.944, delay_seconds: 45 });

    // The stop-event log: the arrival, then the departure 20 s later by the Vehicle's own clock.
    expect(
        stops.map((record) => record.value.event_type),
        "event types in log order",
    ).toEqual(["ARS", "DEP"]);
    expect(stops.map((record) => record.value.stop_id)).toEqual(["1040129", "1040129"]);
    for (const record of stops) {
        expect(writesInteger(record, "event_time"), `event_time of ${record.text}`).toBe(true);
        expect(writesInteger(record, "ingest_time"), `ingest_time of ${record.text}`).toBe(true);
    }
    const [arrival, departure] = stops as [DecodedRecord, DecodedRecord];
    expect((departure.value.event_time as number) - (arrival.value.event_time as number), "ms between them").toBe(
        20_000,
    );

    // The dead-letter log: the message that is not JSON, as the bytes it arrived in, with the reason.
    expect(dead, "dead letters of the vehicle").toHaveLength(1);
    expect(dead[0]?.value).toBe(NOT_JSON);
    expect(dead[0]?.headers.reason).toBe("json_decode_error");
});

const SERVER_TIME_PATH = "/api/v1/server-time";
const RING_TIMEOUT_MS = 60_000;

test("boundary: browser and console-server — every frame the page receives matches its contract", async ({
    page,
}, testInfo) => {
    test.setTimeout(240_000);
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    // The page's own network layer is the witness: what the browser received, before the client reads it.
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    const frames: Frame[] = [];
    session.on("Network.eventSourceMessageReceived", (event) => {
        frames.push({ name: event.eventName, data: event.data });
    });
    const serverTimeAnswers: Promise<{ status: number; text: string }>[] = [];
    page.on("response", (response) => {
        if (new URL(response.url()).pathname === SERVER_TIME_PATH) {
            serverTimeAnswers.push(response.text().then((text) => ({ status: response.status(), text })));
        }
    });
    const messages: ScenarioMessage[] = [
        createPositionReport("before", vehicle, 8, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 6, 60.17, 24.944),
        createPositionReport("standing", vehicle, 3, 60.17005, 24.944),
        ...createSentinelReports(sentinel),
    ];

    await openConsole(page);
    await publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(sentinel));
    await expect
        .poll(async () => (await readHaltRings(page))?.some((ring) => ring.key === getVehicleKey(vehicle)) ?? false, {
            message: `a halt ring of ${getVehicleKey(vehicle)} on the map`,
            timeout: RING_TIMEOUT_MS,
        })
        .toBe(true);
    const answers = await Promise.all(serverTimeAnswers);

    // Each kind arrived at least once, so the validation below is not over an empty list.
    const names = new Set(frames.map((frame) => frame.name));
    expect([...names].sort(), "event names the page received").toEqual([
        "vehicle-backlog",
        "vehicle-halt",
        "vehicle-position",
    ]);
    expect(answers.length, "server-time answers").toBeGreaterThanOrEqual(1);

    // An unknown event name is a failure too, not a frame to skip.
    const failures = findContractFailures(frames, answers);
    await testInfo.attach("contract-failures", { body: failures.join("\n"), contentType: "text/plain" });
    expect(failures, "frames and answers that break their contract").toEqual([]);
});
