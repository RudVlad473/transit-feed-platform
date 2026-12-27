/*
 * The page of the working tree, built and served on this machine: its address, the command that serves it, and
 * how a probe starts and stops it. playwright.config.ts runs the same command as its webServer. Node runs this
 * file directly under look.ts, so it names no other file of the suite without its extension.
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { isNil } from "es-toolkit";

// [nonprod] page_port of project.toml.
export const PAGE_URL = "http://127.0.0.1:18474";

const CLIENT_FOLDER = resolve(import.meta.dirname, "../../../../services/console-client");

/** Builds the page and serves it with vercel.json's headers (the client's vite.page.config.ts). */
export const PAGE_SERVER_COMMAND = `pnpm --dir "${CLIENT_FOLDER}" run preview`;

// The type check and the build took 4.4 to 6.5 s on an idle machine (2026-12-27); the rest is for a loaded one.
export const PAGE_START_LIMIT_MS = 60_000;

const POLL_INTERVAL_MS = 200;
const STOP_LIMIT_MS = 10_000;

const isAnswering = async (): Promise<boolean> => {
    try {
        await fetch(PAGE_URL, { signal: AbortSignal.timeout(1_000) });
        return true;
    } catch {
        return false;
    }
};

/** Starts the server and resolves, once it answers, with what ends it and its children. */
export const startPageServer = async (): Promise<() => Promise<void>> => {
    // A server that is already there could be serving another build.
    if (await isAnswering()) {
        throw new Error(`${PAGE_URL} already answers: stop what holds that port, or name it with CONSOLE_URL`);
    }
    // A process group of its own, so that pnpm, its shell and Vite are ended together.
    const server = spawn(PAGE_SERVER_COMMAND, { shell: true, detached: true, stdio: "inherit" });
    const exited = once(server, "exit");
    const hasExited = (): boolean => !isNil(server.exitCode) || !isNil(server.signalCode);
    const killGroup = (): void => {
        if (!isNil(server.pid) && !hasExited()) {
            process.kill(-server.pid, "SIGTERM");
        }
    };
    // The group is not the terminal's, so an interrupt does not reach it by itself.
    process.on("exit", killGroup);
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
        process.once(signal, () => process.exit(1));
    }

    const stop = async (): Promise<void> => {
        killGroup();
        await exited;
        // The shell can be gone before Vite has let go of the port.
        const deadline = Date.now() + STOP_LIMIT_MS;
        while (await isAnswering()) {
            if (Date.now() > deadline) {
                throw new Error(`${PAGE_URL} still answers after its server was ended`);
            }
            await sleep(POLL_INTERVAL_MS);
        }
    };

    const deadline = Date.now() + PAGE_START_LIMIT_MS;
    while (!(await isAnswering())) {
        if (hasExited() || Date.now() > deadline) {
            await stop();
            throw new Error(`the page server did not answer at ${PAGE_URL}; its output is above`);
        }
        await sleep(POLL_INTERVAL_MS);
    }
    return stop;
};
