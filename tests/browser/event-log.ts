import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { isNil } from "es-toolkit";

/*
 * The event log, read with Kafka's own tools inside the Kafka pod. The topic has one partition
 * (deploy/base/kafka/topics.yaml), so one offset marks a position in it and its keys are in order.
 * The raw log keeps every message the ingest received; the Clean log keeps what the refinement processor let through.
 */
export const RAW_TOPIC = "hfp.vehicle-position.v1";
export const CLEAN_TOPIC = "hfp.vehicle-position.clean.v1";
// The ARS and DEP reports, not cleaned, and every message the ingest Rejected with its reason.
export const STOP_EVENT_TOPIC = "hfp.stop-event.v1";
export const DLQ_TOPIC = "hfp.dlq.v1";
/*
 * kubectl reaches the nonprod cluster through the tunnel that `cluster.fish run` opens.
 * The tools default to a 512 MB heap, which the pod's 1 GiB limit has no room for beside the broker.
 */
const IN_KAFKA_POD = [
    ...["--context", "hsl-nonprod", "-n", "hsl-platform", "exec", "hsl-dual-0", "-c", "kafka", "--"],
    ...["env", "KAFKA_HEAP_OPTS=-Xmx64m"],
];
// Stops a hung command; no result depends on it.
const HANG_LIMIT_MS = 60_000;
const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

const run = promisify(execFile);

/*
 * Both streams: kafka-get-offsets.sh was seen to exit 0 with nothing on stdout, so stderr is
 * what says why.
 */
const runKafkaTool = async (tool: string, args: string[]): Promise<{ stdout: string; stderr: string }> =>
    run("kubectl", [...IN_KAFKA_POD, tool, "--bootstrap-server", "localhost:9092", ...args], {
        timeout: HANG_LIMIT_MS,
        maxBuffer: MAX_OUTPUT_BYTES,
    });

export const readEndOffset = async (topic: string = RAW_TOPIC): Promise<number> => {
    const { stdout, stderr } = await runKafkaTool("bin/kafka-get-offsets.sh", ["--topic", topic]);
    const offset = new RegExp(`^${topic.replaceAll(".", "\\.")}:0:(\\d+)$`, "m").exec(stdout)?.[1];
    if (isNil(offset)) {
        throw new Error(`no end offset of ${topic}; stdout: ${stdout} stderr: ${stderr}`);
    }
    return Number(offset);
};

/** The keys of the records from `start` up to, not including, `end`, in log order. */
export const readKeys = async (start: number, end: number, topic: string = RAW_TOPIC): Promise<string[]> => {
    const count = end - start;
    if (count <= 0) {
        return [];
    }
    // Exactly `count` messages, so the consumer ends on its own and not on a timeout.
    const { stdout, stderr } = await runKafkaTool("bin/kafka-console-consumer.sh", [
        ...["--topic", topic, "--partition", "0", "--offset", String(start), "--max-messages", String(count)],
        ...["--formatter-property", "print.key=true", "--formatter-property", "print.value=false"],
    ]);
    const keys = stdout.split("\n").filter((line) => line !== "");
    if (keys.length !== count) {
        throw new Error(
            `read ${String(keys.length)} keys from offset ${String(start)}, expected ${String(count)}; stderr: ${stderr}`,
        );
    }
    return keys;
};

/*
 * The Avro console consumer is in the schema-registry image, so the records are decoded with the schemas
 * the registry holds and not with a copy kept in these tests. The registry's JVM has 256 MB of heap in a
 * 512 MiB container that peaked near 390 MiB, so the consumer's heap is kept small.
 */
const IN_REGISTRY_POD = [
    ...[
        "--context",
        "hsl-nonprod",
        "-n",
        "hsl-platform",
        "exec",
        "deploy/schema-registry",
        "-c",
        "schema-registry",
        "--",
    ],
    ...["env", "KAFKA_HEAP_OPTS=-Xmx64m"],
];
const BOOTSTRAP_IN_CLUSTER = "hsl-kafka-bootstrap:9092";
const REGISTRY_IN_POD = "http://localhost:8081";
/*
 * The consumer's JVM took 15 to 45 s to start, read and leave on this cluster (2026-12-09), so its own
 * no-record timeout and the hang limit are both above that.
 */
const READ_TIMEOUT_MS = 30_000;
const AVRO_HANG_LIMIT_MS = 180_000;
// Avro's JSON form writes a non-null union value as a one-key object named for its type.
const UNION_BRANCHES = new Set(["string", "int", "long", "float", "double", "boolean", "bytes"]);

export type DecodedRecord = {
    /** The record as the consumer printed it, for a check on how a number is written. */
    text: string;
    /** The record with each union value unwrapped from its type name. */
    value: Record<string, unknown>;
};

const unwrapUnions = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map(unwrapUnions);
    }
    if (!isNil(value) && typeof value === "object") {
        const entries = Object.entries(value);
        const [only] = entries;
        if (entries.length === 1 && only && UNION_BRANCHES.has(only[0])) {
            return unwrapUnions(only[1]);
        }
        return Object.fromEntries(entries.map(([name, inner]) => [name, unwrapUnions(inner)]));
    }
    return value;
};

/** The records from `start` up to, not including, `end`, decoded with their registered schemas, in log order. */
export const readDecodedValues = async (topic: string, start: number, end: number): Promise<DecodedRecord[]> => {
    const count = end - start;
    if (count <= 0) {
        return [];
    }
    const { stdout, stderr } = await run(
        "kubectl",
        [
            ...IN_REGISTRY_POD,
            ...["kafka-avro-console-consumer", "--bootstrap-server", BOOTSTRAP_IN_CLUSTER],
            ...["--topic", topic, "--partition", "0", "--offset", String(start), "--max-messages", String(count)],
            ...[
                "--timeout-ms",
                String(READ_TIMEOUT_MS),
                "--formatter-property",
                `schema.registry.url=${REGISTRY_IN_POD}`,
            ],
        ],
        { timeout: AVRO_HANG_LIMIT_MS, maxBuffer: MAX_OUTPUT_BYTES },
    );
    // This consumer logs its configuration to stdout, beside the records; a record is a JSON object.
    const lines = stdout.split("\n").filter((line) => line.startsWith("{"));
    if (lines.length !== count) {
        throw new Error(
            `decoded ${String(lines.length)} records of ${topic} from offset ${String(start)}, expected ${String(count)}; stderr: ${stderr}`,
        );
    }
    return lines.map((text) => ({ text, value: unwrapUnions(JSON.parse(text)) as Record<string, unknown> }));
};

export type RecordWithHeaders = {
    key: string;
    headers: Record<string, string>;
    /** The value as text: right for a record that holds raw bytes, such as the dead-letter topic's. */
    value: string;
};

// A value never holds this, so the three parts of a line and the headers in the first are split on it.
const HEADERS_SEPARATOR = "|";

/** The records from `start` up to, not including, `end` with their key and headers, in log order. */
export const readRecordsWithHeaders = async (
    topic: string,
    start: number,
    end: number,
): Promise<RecordWithHeaders[]> => {
    const count = end - start;
    if (count <= 0) {
        return [];
    }
    const { stdout, stderr } = await runKafkaTool("bin/kafka-console-consumer.sh", [
        ...["--topic", topic, "--partition", "0", "--offset", String(start), "--max-messages", String(count)],
        ...["--timeout-ms", String(READ_TIMEOUT_MS)],
        ...["--formatter-property", "print.headers=true", "--formatter-property", "print.key=true"],
        ...["--formatter-property", `headers.separator=${HEADERS_SEPARATOR}`],
    ]);
    const lines = stdout.split("\n").filter((line) => line !== "");
    if (lines.length !== count) {
        throw new Error(
            `read ${String(lines.length)} records of ${topic} from offset ${String(start)}, expected ${String(count)}; stderr: ${stderr}`,
        );
    }
    return lines.map((line) => {
        const [headerText = "", key = "", ...valueParts] = line.split("\t");
        const headers = Object.fromEntries(
            headerText.split(HEADERS_SEPARATOR).map((header) => {
                const colon = header.indexOf(":");
                return [header.slice(0, colon), header.slice(colon + 1)];
            }),
        );
        return { key, headers, value: valueParts.join("\t") };
    });
};
