import { type Browser, chromium, type JSHandle, type Page } from "@playwright/test";

import { type DeckInstance, findDeck } from "./map-trails.ts";

/*
 * A browser window to look at the console with: visible, on this host's GPU, collecting what the page
 * reports. It holds no assertion; a probe, run by look.ts, says what to do with it. Node runs this file
 * directly, so its relative imports name the `.ts` extension.
 */

// The SSH tunnel to nonprod forwards the console here (scripts/cluster/cluster.fish).
const CONSOLE_ORIGIN = "http://127.0.0.1:18473";

const GPU_ARGS = [
    "--use-gl=angle",
    "--use-angle=gl",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--enable-gpu-rasterization",
];

/*
 * Forcing Mesa's d3d12 driver is what lets Chromium reach the GPU through WSL2's /dev/dxg; without it
 * Mesa picks llvmpipe.
 */
const getGpuEnvironment = () => ({
    ...process.env,
    GALLIUM_DRIVER: "d3d12",
    LD_LIBRARY_PATH: `/usr/lib/wsl/lib:${process.env.LD_LIBRARY_PATH ?? ""}`,
});

export type VisibleWindow = {
    browser: Browser;
    page: Page;
    /** Every error the page has thrown. */
    pageErrors: string[];
    /** Every console message of the page, as `type: text`. */
    consoleMessages: string[];
    /** CONSOLE_URL when it is set, else the console on nonprod at the path. */
    getConsoleUrl: (path?: string) => string;
    /** Loads the console. A route the probe needs is set on `page` before this. */
    open: (path?: string) => Promise<void>;
    /** Saves `<name>.png` into the screenshot folder and returns its path. */
    takeScreenshot: (name: string) => Promise<string>;
    /** The deck.gl instance of the map, or a handle holding null while the map is not there. */
    findDeck: () => Promise<JSHandle<DeckInstance | null>>;
    /** The WebGL renderer's name, which says whether the page draws on the GPU or in software. */
    readRenderer: () => Promise<string>;
    close: () => Promise<void>;
};

/** A window is opened, because headless understates the lag; HEADLESS=1 opts out. */
export const openVisibleWindow = async (screenshotFolder: string): Promise<VisibleWindow> => {
    const browser = await chromium.launch({
        headless: process.env.HEADLESS === "1",
        args: GPU_ARGS,
        env: getGpuEnvironment(),
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const pageErrors: string[] = [];
    const consoleMessages: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
    const getConsoleUrl = (path = "/") => process.env.CONSOLE_URL ?? new URL(path, CONSOLE_ORIGIN).href;

    return {
        browser,
        page,
        pageErrors,
        consoleMessages,
        getConsoleUrl,
        open: async (path) => {
            await page.goto(getConsoleUrl(path));
        },
        takeScreenshot: async (name) => {
            const file = `${screenshotFolder}/${name}.png`;
            await page.screenshot({ path: file });
            return file;
        },
        findDeck: () => findDeck(page),
        readRenderer: () =>
            page.evaluate(() => {
                const gl = document.createElement("canvas").getContext("webgl2");
                const info = gl?.getExtension("WEBGL_debug_renderer_info");
                return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "no webgl2";
            }),
        close: () => browser.close(),
    };
};
