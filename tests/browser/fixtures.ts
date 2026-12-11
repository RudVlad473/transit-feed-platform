import { useContextWithoutWebGl } from "./drivers/console/browser-without-webgl";
import { ConsolePage } from "./drivers/console/console-page";
import { expect, routeMapOrigin, test as base } from "./drivers/map/map-origin";

/*
 * What a spec is handed: the map-origin driver's `test`, so that no case reaches a host outside the console,
 * with the drivers built for it.
 */

type ConsoleFixtures = {
    consolePage: ConsolePage;
    /** The console in a browser without WebGL 2, and the requests it made that no saved file answers. */
    consoleWithoutWebGl: { consolePage: ConsolePage; unrouted: string[] };
};

export const test = base.extend<ConsoleFixtures>({
    consolePage: async ({ page }, use) => {
        await use(new ConsolePage(page));
    },
    consoleWithoutWebGl: async ({ playwright, baseURL }, use) => {
        await useContextWithoutWebGl(playwright, baseURL, async (context) => {
            // The auto fixture routes the test's own context, not one of a browser launched here.
            const unrouted = await routeMapOrigin(context, baseURL);
            await use({ consolePage: new ConsolePage(await context.newPage()), unrouted });
        });
    },
});

export { expect };
