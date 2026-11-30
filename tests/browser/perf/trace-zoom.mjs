// Where the zoom cycle's time goes: a Chromium trace of six wheel notches out and six in, summed by
// thread and event name. Run from the repository root: node tests/browser/perf/trace-zoom.mjs
// Headed by default (HEADLESS=1 for headless), on the real GPU as frame-baseline.mjs; same refusal.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const URL = process.env.CONSOLE_URL ?? "http://127.0.0.1:18473/";
process.env.GALLIUM_DRIVER = "d3d12";
process.env.LD_LIBRARY_PATH = `/usr/lib/wsl/lib:${process.env.LD_LIBRARY_PATH ?? ""}`;
const args = [
    "--use-gl=angle",
    "--use-angle=gl",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--enable-gpu-rasterization",
];

const browser = await chromium.launch({ headless: process.env.HEADLESS === "1", args });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(URL);
await page.waitForTimeout(Number(process.env.WARMUP_MS ?? 20000));

const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    return gl === null
        ? "no webgl2"
        : gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
});
console.log("renderer:", renderer);
if (!renderer.includes("NVIDIA")) {
    console.log("REFUSING to trace: not the real GPU");
    await browser.close();
    process.exit(1);
}

await browser.startTracing(page, {
    categories: [
        "devtools.timeline",
        "disabled-by-default-devtools.timeline",
        "v8.execute",
        "disabled-by-default-v8.cpu_profiler",
        "gpu",
        "cc",
        "viz",
        "toplevel",
    ],
});
await page.mouse.move(640, 400);
// DEEP=1 zooms in past the opening view first, where the 3D buildings stand out (about zoom 16.5), then out
// and back in; without it the cycle goes out and back and never shows them.
const inFirst = process.env.DEEP === "1";
const steps = inFirst ? [-240, 240, -240] : [240, -240];
const counts = inFirst ? [4, 6, 2] : [6, 6];
for (const [index, delta] of steps.entries()) {
    for (let i = 0; i < counts[index]; i++) {
        await page.mouse.wheel(0, delta);
        await page.waitForTimeout(500);
    }
    await page.waitForTimeout(index === 0 && inFirst ? 2500 : 1500);
}
const buffer = await browser.stopTracing();
await browser.close();

if (process.env.TRACE_OUT !== undefined) {
    writeFileSync(process.env.TRACE_OUT, buffer);
}
const events = JSON.parse(buffer.toString()).traceEvents;
const threadNames = new Map();
for (const e of events) {
    if (e.ph === "M" && e.name === "thread_name") {
        threadNames.set(`${e.pid}:${e.tid}`, e.args.name);
    }
}
// Complete events ("X") carry their own duration; sum by thread and name, in ms.
const totals = new Map();
for (const e of events) {
    if (e.ph !== "X" || e.dur === undefined) {
        continue;
    }
    const thread = threadNames.get(`${e.pid}:${e.tid}`) ?? "?";
    const key = `${thread} | ${e.name}`;
    const entry = totals.get(key) ?? { ms: 0, n: 0, max: 0 };
    entry.ms += e.dur / 1000;
    entry.n += 1;
    entry.max = Math.max(entry.max, e.dur / 1000);
    totals.set(key, entry);
}
// The longest main-thread script calls, with the function and file that ran: what a long task was doing.
const longCalls = events
    .filter(
        (e) =>
            e.ph === "X" &&
            (e.name === "FunctionCall" || e.name === "EvaluateScript") &&
            e.dur > Number(process.env.LONG_MS ?? 60) * 1000 &&
            threadNames.get(`${e.pid}:${e.tid}`) === "CrRendererMain",
    )
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 12);
console.log(`-- main-thread script calls over ${process.env.LONG_MS ?? "60"} ms (${longCalls.length.toString()} shown)`);
for (const e of longCalls) {
    const data = e.args?.data ?? {};
    const file = String(data.url ?? "").split("/").pop();
    console.log(
        `${(e.dur / 1000).toFixed(0).padStart(7)} ms  ${String(data.functionName ?? "(anonymous)")}  ${file}:${String(data.lineNumber ?? "?")}`,
    );
}
// Inside the longest call: the nested events on the same thread, grouped by name and function, by total time.
if (longCalls.length > 0) {
    const [longest] = longCalls;
    const inside = new Map();
    for (const e of events) {
        const within = e.ph === "X" && e.tid === longest.tid && e.pid === longest.pid && e !== longest;
        if (!within || e.ts < longest.ts || e.ts + e.dur > longest.ts + longest.dur || e.dur < 3000) {
            continue;
        }
        const key = `${e.name} ${String(e.args?.data?.functionName ?? "")}`.trim();
        const entry = inside.get(key) ?? { ms: 0, n: 0 };
        entry.ms += e.dur / 1000;
        entry.n += 1;
        inside.set(key, entry);
    }
    console.log(`-- inside the longest call (${(longest.dur / 1000).toFixed(0)} ms), nested events of 3 ms or more`);
    for (const [key, v] of [...inside.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 10)) {
        console.log(`${v.ms.toFixed(0).padStart(7)} ms  n=${v.n.toString().padStart(4)}  ${key}`);
    }
}
// V8's sampling profile, for the same interval: self time by function, from the profile chunks of that thread.
if (longCalls.length > 0) {
    const [longest] = longCalls;
    const nodes = new Map();
    const self = new Map();
    // A profile's sample times run on from its start time through every chunk, in order.
    const profile = events.find((e) => e.name === "Profile" && e.pid === longest.pid && e.tid === longest.tid);
    let at = Number(profile?.args?.data?.startTime ?? 0);
    // A chunk is emitted by the profiler thread, so it is matched to its profile by id, not by thread.
    const profileId = profile?.id ?? profile?.id2?.local;
    for (const e of events) {
        const sameProfile = e.pid === longest.pid && (e.id ?? e.id2?.local) === profileId;
        if (e.name !== "ProfileChunk" || !sameProfile) {
            continue;
        }
        const chunk = e.args?.data?.cpuProfile;
        for (const node of chunk?.nodes ?? []) {
            nodes.set(node.id, node.callFrame);
        }
        const deltas = e.args?.data?.timeDeltas ?? [];
        for (const [i, id] of (chunk?.samples ?? []).entries()) {
            at += deltas[i] ?? 0;
            if (at >= longest.ts && at <= longest.ts + longest.dur) {
                self.set(id, (self.get(id) ?? 0) + (deltas[i] ?? 0));
            }
        }
    }
    console.log(`-- profile found: ${String(profile !== undefined)}, ${nodes.size.toString()} nodes`);
    const byFunction = new Map();
    for (const [id, us] of self.entries()) {
        const frame = nodes.get(id);
        const key = `${frame?.functionName || "(anonymous)"}  ${String(frame?.url ?? "").split("/").pop()}:${String(frame?.lineNumber ?? "?")}`;
        byFunction.set(key, (byFunction.get(key) ?? 0) + us / 1000);
    }
    console.log("-- V8 sampled self time inside the longest call");
    for (const [key, ms] of [...byFunction.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
        console.log(`${ms.toFixed(0).padStart(7)} ms  ${key}`);
    }
}
console.log("-- heaviest events by thread and name");
const top = [...totals.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, Number(process.env.TOP ?? 30));
for (const [key, v] of top) {
    console.log(
        `${v.ms.toFixed(0).padStart(7)} ms  n=${v.n.toString().padStart(6)}  max ${v.max.toFixed(1).padStart(6)}  ${key}`,
    );
}
