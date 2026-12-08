import { isNil } from "es-toolkit";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// The event log, read with Kafka's own tools inside the Kafka pod. The topic has one partition
// (deploy/base/kafka/topics.yaml), so one offset marks a position in it and its keys are in order.
// The raw log keeps every message the ingest received; the Clean log keeps what the refinement processor let through.
const RAW_TOPIC = "hfp.vehicle-position.v1";
export const CLEAN_TOPIC = "hfp.vehicle-position.clean.v1";
// kubectl reaches the nonprod cluster through the tunnel that `cluster.fish run` opens.
// The tools default to a 512 MB heap, which the pod's 1 GiB limit has no room for beside the broker.
const IN_KAFKA_POD = [
  ...["--context", "hsl-nonprod", "-n", "hsl-platform", "exec", "hsl-dual-0", "-c", "kafka", "--"],
  ...["env", "KAFKA_HEAP_OPTS=-Xmx64m"],
];
// Stops a hung command; no result depends on it.
const HANG_LIMIT_MS = 60_000;
const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

const run = promisify(execFile);

// Both streams: kafka-get-offsets.sh was seen to exit 0 with nothing on stdout, so stderr is
// what says why.
async function runKafkaTool(tool: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return run("kubectl", [...IN_KAFKA_POD, tool, "--bootstrap-server", "localhost:9092", ...args], {
    timeout: HANG_LIMIT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
  });
}

export async function readEndOffset(topic: string = RAW_TOPIC): Promise<number> {
  const { stdout, stderr } = await runKafkaTool("bin/kafka-get-offsets.sh", ["--topic", topic]);
  const offset = new RegExp(`^${topic.replaceAll(".", "\\.")}:0:(\\d+)$`, "m").exec(stdout)?.[1];
  if (isNil(offset)) {
    throw new Error(`no end offset of ${topic}; stdout: ${stdout} stderr: ${stderr}`);
  }
  return Number(offset);
}

/** The keys of the records from `start` up to, not including, `end`, in log order. */
export async function readKeys(start: number, end: number, topic: string = RAW_TOPIC): Promise<string[]> {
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
    throw new Error(`read ${keys.length} keys from offset ${start}, expected ${count}; stderr: ${stderr}`);
  }
  return keys;
}
