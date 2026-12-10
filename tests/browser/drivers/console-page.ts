import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page } from "@playwright/test";

import { type DrawnTrail, readLayerIds, readMapTrails } from "./map-trails";

/*
 * The page object of the console's one page: how its parts are found and what can be done with it.
 * It holds no assertion; what must be true is said in the specs and in dsl/.
 */

const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
const SECONDS_SINCE_DATA = /^Last data (\d+) s ago$/;

/** What has the keyboard focus, and whether its outline can be seen. */
export type FocusedStop = {
    stop: string | null;
    isFocusVisible: boolean;
    hasOutline: boolean;
    isOutlineClipped: boolean;
};

export class ConsolePage {
    /** The Staleness banner; it is there and empty while the data is fresh. */
    readonly banner: Locator;
    /** The label that says how old the newest data is, or that there is none yet. */
    readonly lastDataLabel: Locator;
    readonly latencyMeter: Locator;

    readonly #page: Page;
    readonly #map: Locator;

    constructor(page: Page) {
        this.#page = page;
        this.#map = page.getByRole("region", { name: "Vehicle map" });
        // The trail slider's <output> has the status role too; its text is the trail's seconds.
        this.banner = page.getByRole("status").filter({ hasNotText: /^\d+ s$/ });
        this.lastDataLabel = page.getByText(/^(No data yet|Last data \d+ s ago)$/);
        this.latencyMeter = page.getByText(/^Event to screen /);
    }

    /** Opens the console, waits for the answer to its stream request and returns that answer's status. */
    async open(): Promise<number> {
        const stream = this.#page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
            timeout: FIRST_LOAD_TIMEOUT_MS,
        });
        await this.#page.goto("/");
        return (await stream).status();
    }

    findHeading(name: string): Locator {
        return this.#page.getByRole("heading", { name });
    }

    /** A text inside the "Vehicle map" region. */
    findMapText(text: string): Locator {
        return this.#map.getByText(text);
    }

    /** The seconds the "last data" label counts, once it counts any. */
    async readSecondsSinceLastData(): Promise<number> {
        const text = await this.#page.getByText(SECONDS_SINCE_DATA).textContent();
        return Number(SECONDS_SINCE_DATA.exec(text ?? "")?.[1]);
    }

    /** The ids of the map's layers in drawing order, or null while the map is not there. */
    async readLayerIds(): Promise<string[] | null> {
        return readLayerIds(this.#page);
    }

    async readTrails(): Promise<DrawnTrail[] | null> {
        return readMapTrails(this.#page);
    }

    /** Returns the list that every error the page throws from now on is added to. */
    collectPageErrors(): string[] {
        const errors: string[] = [];
        this.#page.on("pageerror", (error) => errors.push(error.message));
        return errors;
    }

    async pressTab(): Promise<void> {
        await this.#page.keyboard.press("Tab");
    }

    // Two of the stops are third-party elements with no role or name of their own to select them by.
    async readFocus(): Promise<FocusedStop> {
        return this.#page.evaluate(() => {
            const element = document.activeElement as HTMLElement;
            const style = getComputedStyle(element);
            const names: [string, string][] = [
                [".deck-events-root", "deck-events-root"],
                [".maplibregl-canvas", "map canvas"],
                ["input[type=range]", "trail slider"],
            ];
            const name = names.find(([selector]) => element.matches(selector))?.[1];
            /*
             * An ancestor that hides its overflow cuts off an outline reaching past it, and the computed style
             * stays the same. Not seen here: an outline covered by something drawn over it.
             */
            const box = element.getBoundingClientRect();
            const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
            let isOutlineClipped = false;
            for (let parent = element.parentElement; parent; parent = parent.parentElement) {
                if (getComputedStyle(parent).overflow !== "visible") {
                    const frame = parent.getBoundingClientRect();
                    isOutlineClipped ||=
                        box.left - reach < frame.left ||
                        box.top - reach < frame.top ||
                        box.right + reach > frame.right ||
                        box.bottom + reach > frame.bottom;
                }
            }
            return {
                stop: name ?? element.textContent,
                isFocusVisible: element.matches(":focus-visible"),
                hasOutline: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0,
                isOutlineClipped,
            };
        });
    }

    /** Runs axe over the page with the rules that carry one of the tags. */
    async scanAccessibility(tags: string[]) {
        return new AxeBuilder({ page: this.#page }).withTags(tags).analyze();
    }
}
