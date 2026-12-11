import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Node's ESM resolution wants the file extension on a path inside a package.
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

/*
 * The push-stream and server-time contracts, as the console-server publishes them. The JSON Schema files
 * in contracts/ are the single source (ADR-tech-0017); nothing here restates a field.
 */
const CONTRACTS = fileURLToPath(new URL("../../../../contracts/", import.meta.url));

// The SSE event names of contracts/*-event.schema.json, each with the file that describes its data line.
const FRAME_FILES = {
    "vehicle-backlog": "vehicle-backlog-event.schema.json",
    "vehicle-position": "vehicle-position-event.schema.json",
    "vehicle-halt": "vehicle-halt-event.schema.json",
} as const;

export type FrameName = keyof typeof FRAME_FILES;

const ajv = new Ajv2020({ strict: true });
addFormats(ajv);

const compile = (file: string): ValidateFunction =>
    ajv.compile(JSON.parse(readFileSync(`${CONTRACTS}${file}`, "utf8")) as object);

/** One validator per SSE event name. A name that is not a key here is not in the contract. */
export const frameValidators: Record<FrameName, ValidateFunction> = {
    "vehicle-backlog": compile(FRAME_FILES["vehicle-backlog"]),
    "vehicle-position": compile(FRAME_FILES["vehicle-position"]),
    "vehicle-halt": compile(FRAME_FILES["vehicle-halt"]),
};

export const serverTimeValidator: ValidateFunction = compile("server-time.schema.json");

const isFrameName = (name: string): name is FrameName => Object.hasOwn(FRAME_FILES, name);

export type Frame = { name: string; data: string };
export type ServerTimeAnswer = { status: number; text: string };

/** Each frame and answer that breaks its contract, as one line of text with the frame's own text. */
export const findContractFailures = (frames: Frame[], answers: ServerTimeAnswer[]): string[] => {
    const failures: string[] = [];
    for (const { name, data } of frames) {
        if (!isFrameName(name)) {
            failures.push(`unknown event name ${name}: ${data}`);
            continue;
        }
        const validate = frameValidators[name];
        if (!validate(JSON.parse(data))) {
            failures.push(`${name}: ${JSON.stringify(validate.errors)} in ${data}`);
        }
    }
    for (const { status, text } of answers) {
        if (status !== 200 || !serverTimeValidator(JSON.parse(text))) {
            failures.push(
                `server-time: status ${String(status)}, ${JSON.stringify(serverTimeValidator.errors)} in ${text}`,
            );
        }
    }
    return failures;
};
