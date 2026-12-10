/*
 * Frame-time baseline for the console page on the real GPU. Run: node drivers/perf/frame-baseline.mjs
 * Chromium with Mesa's d3d12 driver. Chromium's default on this host is software rendering
 * (SwiftShader), whose frame times mean nothing, so the run refuses to measure unless the WebGL
 * renderer string names the NVIDIA GPU.
 */
import { chromium } from "@playwright/test";

const URL = process.env.CONSOLE_URL ?? "http://127.0.0.1:18473/?metrics";
const args = [
    "--use-gl=angle",
    "--use-angle=gl",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--enable-gpu-rasterization",
];
/*
 * Forcing Mesa's d3d12 driver is what lets Chromium reach the GPU through WSL2's /dev/dxg; without
 * it Mesa picks llvmpipe. A window opens, because headless understates the lag; HEADLESS=1 opts out.
 */
process.env.GALLIUM_DRIVER = "d3d12";
process.env.LD_LIBRARY_PATH = `/usr/lib/wsl/lib:${process.env.LD_LIBRARY_PATH ?? ""}`;

const browser = await chromium.launch({ headless: process.env.HEADLESS === "1", args });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

/*
 * STYLE_EXPERIMENT rewrites the OpenFreeMap style in flight, to see which of its layers costs frame time:
 * drop-<type> drops that layer type (symbol, line, fill, fill-extrusion), bare-map keeps only its background layer.
 */
const experiment = process.env.STYLE_EXPERIMENT;
if (experiment !== undefined) {
    await page.route("**/styles/*", async (route) => {
        const response = await route.fetch();
        const style = await response.json();
        const before = style.layers.length;
        /*
         * drop-ids:<a>,<b> drops the layers whose id starts with any listed prefix.
         * drop-types:<a>,<b> drops every layer of those types.
         */
        const prefixes = experiment.startsWith("drop-ids:") ? experiment.slice(9).split(",") : [];
        const types = experiment.startsWith("drop-types:") ? experiment.slice(11).split(",") : [];
        style.layers = style.layers.filter((layer) => {
            if (types.length > 0) {
                return !types.includes(layer.type);
            }
            if (prefixes.length > 0) {
                return !prefixes.some((p) => layer.id.startsWith(p));
            }
            return experiment.startsWith("drop-") ? layer.type !== experiment.slice(5) : layer.type === "background";
        });
        console.log(`style ${experiment}: ${before.toString()} -> ${style.layers.length.toString()} layers`);
        await route.fulfill({ response, json: style });
    });
}
await page.goto(URL);
await page.waitForTimeout(Number(process.env.WARMUP_MS ?? 3000));

const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl === null) {
        return "no webgl2";
    }
    return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
});
console.log("renderer:", renderer);
if (!renderer.includes("NVIDIA")) {
    console.log("REFUSING to measure: not the real GPU");
    await browser.close();
    process.exit(1);
}

// Frame intervals from requestAnimationFrame, plus long tasks, over `ms` while `action` runs.
const measure = async (label, ms, action) => {
    await page.evaluate(() => {
        window.__f = { t: [], long: [], last: performance.now() };
        const tick = (now) => {
            window.__f.t.push(now - window.__f.last);
            window.__f.last = now;
            window.__f.raf = requestAnimationFrame(tick);
        };
        window.__f.raf = requestAnimationFrame(tick);
        new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
                window.__f.long.push(e.duration);
            }
        }).observe({ entryTypes: ["longtask"] });
    });
    await action(ms);
    const r = await page.evaluate(() => {
        cancelAnimationFrame(window.__f.raf);
        const t = [...window.__f.t].slice(1).sort((a, b) => a - b);
        const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))];
        return {
            frames: t.length,
            p50: q(0.5),
            p95: q(0.95),
            p99: q(0.99),
            max: t[t.length - 1],
            over33: t.filter((x) => x > 33.4).length,
            over100: t.filter((x) => x > 100).length,
            longTasks: window.__f.long.length,
            longTaskMax: Math.max(0, ...window.__f.long),
        };
    });
    const line = await page.evaluate(() => document.body.innerText.match(/fps [^\n]*/)?.[0] ?? "no readout");
    console.log(
        label,
        JSON.stringify(r, (k, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v)),
    );
    console.log("  readout:", line);
};

// With INPUT_FIRST=1 the pointer moves over the map before the first measurement, with no zoom.
if (process.env.INPUT_FIRST === "1") {
    await page.mouse.move(600, 380);
    await page.mouse.move(640, 400);
    await page.waitForTimeout(2000);
}

if (process.env.OPENING_ONLY === "1") {
    await measure("opening-view", 6000, (ms) => page.waitForTimeout(ms));
    await browser.close();
    process.exit(0);
}

// With ZOOM_OUT_FIRST=1 the opening view is measured, then each zoom-out notch, before anything else.
if (process.env.ZOOM_OUT_FIRST === "1") {
    await measure("opening-view", 4000, (ms) => page.waitForTimeout(ms));
    await page.mouse.move(640, 400);
    for (let i = 1; i <= 6; i++) {
        await page.mouse.wheel(0, 240);
        await page.waitForTimeout(3000);
        await measure(`zoom-out-step-${i.toString()}`, 4000, (ms) => page.waitForTimeout(ms));
    }
}

/*
 * Zoom in past the opening view to where the 3D buildings stand out (four wheel notches of 240 are about
 * 3.5 zoom levels, so zoom 13 becomes about 16.5), hold while the tiles arrive, then out past the building
 * zoom (6 notches back down) and in again. SHOT_DIR saves a screenshot at the deepest point, so the run can
 * show that the buildings were on screen. The cycle that zooms only out and back never shows them.
 */
const zoomDeep = async () => {
    await page.mouse.move(640, 400);
    for (let i = 0; i < 4; i++) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(500);
    }
    await page.waitForTimeout(2500);
    if (process.env.SHOT_DIR !== undefined) {
        await page.screenshot({ path: `${process.env.SHOT_DIR}/deepest.png` });
    }
    for (let i = 0; i < 6; i++) {
        await page.mouse.wheel(0, 240);
        await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1500);
    for (let i = 0; i < 2; i++) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1500);
};
/*
 * Crossing the building zoom: from the opening view (zoom 13) two wheel notches in is about zoom 14.7, where the
 * 3D buildings appear. Measured in, out and in again, so the first crossing (tiles arriving) and a repeat
 * (tiles cached) are separate numbers. SHOT_DIR saves a screenshot after each step.
 */
if (process.env.CROSS_ONLY === "1") {
    const step = async (label, delta, notches) => {
        await measure(label, 0, async () => {
            await page.mouse.move(640, 400);
            for (let i = 0; i < notches; i++) {
                await page.mouse.wheel(0, delta);
                await page.waitForTimeout(500);
            }
            await page.waitForTimeout(3000);
        });
        if (process.env.SHOT_DIR !== undefined) {
            await page.screenshot({ path: `${process.env.SHOT_DIR}/${label}.png` });
        }
    };
    await step("cross-in-1", -240, 2);
    await step("cross-out-1", 240, 2);
    await step("cross-in-2", -240, 2);
    await step("cross-out-2", 240, 2);
    await step("cross-in-3", -240, 2);
    await browser.close();
    process.exit(0);
}
if (process.env.DEEP_ONLY === "1") {
    // DEEP_REPEAT=2 runs the cycle again in the same page: a first-use cost, such as a shader compile, is gone then.
    for (let pass = 1; pass <= Number(process.env.DEEP_REPEAT ?? 1); pass++) {
        await measure(pass === 1 ? "zoom-in-deep" : `zoom-in-deep-pass-${pass.toString()}`, 0, zoomDeep);
    }
    await browser.close();
    process.exit(0);
}

await measure("motion-10s", 10000, (ms) => page.waitForTimeout(ms));

// B: zoom out three wheel notches and back in, across the building minzoom.
const zoomCycle = async () => {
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
};
await measure("zoom-out-in", 0, zoomCycle);

// C: live motion again once the zoom's tiles and the load-time work are done.
await measure("motion-10s-after-zoom", 10000, (ms) => page.waitForTimeout(ms));

// D: motion at each zoom step, to see which view makes frames slow. Zoom in 8 notches.
if (process.env.ZOOM_STEPS === "1") {
    await page.mouse.move(640, 400);
    for (let i = 1; i <= 8; i++) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(3000);
        await measure(`zoom-in-step-${i.toString()}`, 4000, (ms) => page.waitForTimeout(ms));
    }
}

await browser.close();
