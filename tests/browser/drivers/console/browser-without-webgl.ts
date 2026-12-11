import { type BrowserContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { isNil } from "es-toolkit";

const NO_WEBGL_ARGS = ["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"];

/*
 * A context of a Chromium that has no WebGL 2, closed with its browser once `use` is done. It is a browser of
 * its own because launch arguments are a worker's option, which a describe block cannot change.
 */
export const useContextWithoutWebGl = async (
    playwright: PlaywrightWorkerArgs["playwright"],
    baseURL: string | undefined,
    use: (context: BrowserContext) => Promise<void>,
): Promise<void> => {
    const browser = await playwright.chromium.launch({ args: NO_WEBGL_ARGS });
    try {
        await use(await browser.newContext(isNil(baseURL) ? {} : { baseURL }));
    } finally {
        await browser.close();
    }
};
