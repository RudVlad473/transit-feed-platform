// Where the zoom cycle's time goes: a Chromium trace of the zoom, summed by thread and event name, with
// the long main-thread tasks named. Run from the repository root: node tests/browser/perf/trace-zoom.mjs
// Headed by default (HEADLESS=1 for headless), on the real GPU as frame-baseline.mjs; same refusal.
// Variables: DEEP=1 zooms in past the opening view first (where the 3D buildings stand out); WARM_PASS=1 runs
// the sequence once untraced first, so a first-use cost such as a shader compile is not in the trace;
// LONG_MS (default 50) is the shortest main-thread task listed; TRACE_OUT=<file> keeps the raw trace.
import { chromium } from "@playwright/test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const PAGE_URL = process.env.CONSOLE_URL ?? "http://127.0.0.1:18473/";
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
// DIST_DIR=<folder> serves a build of the console from that folder in place of the deployed one (for
// instance an unminified build, so the functions in a trace have names); every other request goes through.
if (process.env.DIST_DIR !== undefined) {
    const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css" };
    await page.route(`${new URL(PAGE_URL).origin}/**`, async (route) => {
        const { pathname } = new URL(route.request().url());
        const file = pathname === "/" ? "index.html" : pathname.slice(1);
        const local = `${process.env.DIST_DIR}/${file}`;
        const served = (pathname === "/" || pathname.startsWith("/assets/")) && existsSync(local);
        if (!served) {
            await route.continue();
            return;
        }
        const extension = file.slice(file.lastIndexOf("."));
        await route.fulfill({ body: readFileSync(local), contentType: types[extension] ?? "application/octet-stream" });
    });
}
await page.goto(PAGE_URL);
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

// The deep sequence is four notches in (about zoom 16.5), six out and two in; the shallow one goes out and back.
const inFirst = process.env.DEEP === "1";
const steps = inFirst ? [-240, 240, -240] : [240, -240];
const counts = inFirst ? [4, 6, 2] : [6, 6];
const zoomSequence = async () => {
    await page.mouse.move(640, 400);
    for (const [index, delta] of steps.entries()) {
        for (let i = 0; i < counts[index]; i++) {
            await page.mouse.wheel(0, delta);
            await page.waitForTimeout(500);
        }
        await page.waitForTimeout(index === 0 && inFirst ? 2500 : 1500);
    }
};
if (process.env.WARM_PASS === "1") {
    await zoomSequence();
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
await zoomSequence();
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

// The long main-thread tasks: what a hitch is made of. A task is a whole slice of the thread's work, so
// everything nested in it (script calls, GL calls, garbage collection) is attributed to it.
const longMs = Number(process.env.LONG_MS ?? 50);
const longTasks = events
    .filter(
        (e) =>
            e.ph === "X" &&
            e.name === "RunTask" &&
            e.dur > longMs * 1000 &&
            threadNames.get(`${e.pid}:${e.tid}`) === "CrRendererMain",
    )
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 12);
console.log(`-- main-thread tasks over ${longMs.toString()} ms (${longTasks.length.toString()} shown, longest first)`);
for (const e of longTasks) {
    console.log(`${(e.dur / 1000).toFixed(0).padStart(7)} ms`);
}

// Nested events inside those tasks, by name and function, by total time (events of 3 ms or more).
const insideAny = (e) => longTasks.some((t) => e.tid === t.tid && e.pid === t.pid && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur);
const inside = new Map();
for (const e of events) {
    if (e.ph !== "X" || e.dur === undefined || e.dur < 3000 || longTasks.includes(e) || !insideAny(e)) {
        continue;
    }
    const key = `${e.name} ${String(e.args?.data?.functionName ?? "")}`.trim();
    const entry = inside.get(key) ?? { ms: 0, n: 0 };
    entry.ms += e.dur / 1000;
    entry.n += 1;
    inside.set(key, entry);
}
console.log("-- nested events of 3 ms or more inside those tasks");
for (const [key, v] of [...inside.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 12)) {
    console.log(`${v.ms.toFixed(0).padStart(7)} ms  n=${v.n.toString().padStart(4)}  ${key}`);
}

// V8's sampling profile over the same intervals: self time by function, summed across the tasks.
if (longTasks.length > 0) {
    const [first] = longTasks;
    const nodes = new Map();
    const self = new Map();
    // A profile's sample times run on from its start time through every chunk, in order.
    const profile = events.find((e) => e.name === "Profile" && e.pid === first.pid && e.tid === first.tid);
    let at = Number(profile?.args?.data?.startTime ?? 0);
    // A chunk is emitted by the profiler thread, so it is matched to its profile by id, not by thread.
    const profileId = profile?.id ?? profile?.id2?.local;
    for (const e of events) {
        const sameProfile = e.pid === first.pid && (e.id ?? e.id2?.local) === profileId;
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
            if (longTasks.some((t) => at >= t.ts && at <= t.ts + t.dur)) {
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
    console.log("-- V8 sampled self time inside the long tasks, summed");
    for (const [key, ms] of [...byFunction.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14)) {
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
