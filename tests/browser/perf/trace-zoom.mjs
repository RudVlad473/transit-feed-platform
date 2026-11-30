// Where the zoom cycle's time goes: a Chromium trace of six wheel notches out and six in, summed by
// thread and event name. Run from the repository root: node tests/browser/perf/trace-zoom.mjs
// Headed by default (HEADLESS=1 for headless), on the real GPU as frame-baseline.mjs; same refusal.
import { chromium } from "@playwright/test";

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
        "gpu",
        "cc",
        "viz",
        "toplevel",
    ],
});
await page.mouse.move(640, 400);
for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(500);
}
await page.waitForTimeout(1500);
for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(500);
}
await page.waitForTimeout(1500);
const buffer = await browser.stopTracing();
await browser.close();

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
const top = [...totals.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, Number(process.env.TOP ?? 30));
for (const [key, v] of top) {
    console.log(
        `${v.ms.toFixed(0).padStart(7)} ms  n=${v.n.toString().padStart(6)}  max ${v.max.toFixed(1).padStart(6)}  ${key}`,
    );
}
