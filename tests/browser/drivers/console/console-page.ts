import { EventEmitter, once } from "node:events";

import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page } from "@playwright/test";
import { isNil } from "es-toolkit";

import { dragWithRightButton, wheelUntilZoom } from "../map/map-gestures";
import { API_ORIGIN } from "../map/map-origin";
import {
    type DrawnHaltRing,
    type DrawnTrail,
    readBuildingsVisible,
    readHaltRings,
    readLayerIds,
    readMapTrails,
    readPastHaltSpan,
} from "../map/map-trails";
import { readMapView, watchMapPitches } from "../map/map-view";

/*
 * The page object of the console's one page: how its parts are found and what can be done with it.
 * It holds no assertion; what must be true is said in the specs and in dsl/.
 */

const STREAM_PATH = "/api/v1/vehiclePositions:stream";
const HISTORY_PATH = "/api/v1/recordingHistory";
const LOOKUP_PATH = "/api/v1/snapshots:lookup";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
const SECONDS_SINCE_DATA = /^Last data (\d+) s ago$/;
const TIME_FIELD_LABEL = "Time, Helsinki";
const MOST_EXTRA_PRESSES = 6;
// A day of one digit is written after a figure space, which `\s` takes.
const READOUT = /^[A-Z][a-z]{2}\s+\d{1,2} [A-Z][a-z]{2}, \d\d:\d\d:\d\d$/;

/** What has the keyboard focus, and whether its outline can be seen. */
export type FocusedStop = {
    stop: string | null;
    isFocusVisible: boolean;
    hasOutline: boolean;
    outlineColour: string;
    isOutlineClipped: boolean;
    isOutlineInWindow: boolean;
};

type RecordingWindow = Window & { __violations: string[]; __shaderSources: string[] };

export class ConsolePage {
    /** The Staleness banner; it is there and empty while the data is fresh. */
    readonly banner: Locator;
    /** The label that says how old the newest data is, or that there is none yet. */
    readonly lastDataLabel: Locator;
    /** The line of the two latencies, or in a past view the line that says why there is none. */
    readonly latencyMeter: Locator;
    /** The sentence under the two latencies that says what they include. */
    readonly latencyNote: Locator;
    /** The first frame line that `?debug=1` shows on the map. */
    readonly frameReadout: Locator;
    // deck.gl creates the canvas, so it has no role, label or test id to be selected by.
    readonly mapCanvas: Locator;
    /** The slider along the history. */
    readonly timeTrack: Locator;
    /** The button that makes the map flat and tilts it again. */
    readonly tacticalMap: Locator;

    readonly #page: Page;
    readonly #map: Locator;

    constructor(page: Page) {
        this.#page = page;
        this.#map = page.getByRole("region", { name: "Vehicle map" });
        this.mapCanvas = this.#map.locator("canvas").first();
        this.banner = page.getByRole("alert");
        this.lastDataLabel = page.getByText(/^(No data yet|Last data \d+ s ago)$/);
        // Both lines in one locator, so that a page showing both fails on finding two.
        this.latencyMeter = page.getByText(/^(Event to screen |Latency applies to the live view only\.)/);
        this.latencyNote = page.getByText(/^Averages over /);
        this.frameReadout = page.getByText(/^frame p95 /).first();
        this.timeTrack = page.getByRole("slider", { name: /^Time cursor/ });
        this.tacticalMap = page.getByRole("button", { name: /^Tactical map/ });
    }

    /** Turns the wheel over the middle of the map until it is zoomed in to at least `zoom`. */
    async zoomInTo(zoom: number): Promise<void> {
        const { x, y } = await this.#readMapCentre();
        await this.#page.mouse.move(x, y);
        await wheelUntilZoom(this.#page, -100, (present) => present >= zoom);
    }

    /** Drags the middle of the map with the right button, which turns a tilted map. */
    async turnMapByRightDrag(): Promise<void> {
        await dragWithRightButton(this.#page, await this.#readMapCentre());
    }

    async #readMapCentre(): Promise<{ x: number; y: number }> {
        const box = await this.#map.boundingBox();
        if (isNil(box)) {
            throw new Error("the map is not there");
        }
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }

    /**
     * Presses a key with the focus on one of the map's two tab stops: deck.gl's own, which takes the gestures, or the
     * basemap's canvas, which has key handling of its own.
     */
    async pressKeyOnMap(stop: "deck" | "basemap", key: string): Promise<void> {
        // Neither has a role or a name of its own to be selected by.
        const element = this.#map.locator(stop === "deck" ? ".deck-events-root" : ".maplibregl-canvas");
        await element.press(key);
    }

    /** Asks the browser for reduced motion from now on. */
    async askForReducedMotion(): Promise<void> {
        await this.#page.emulateMedia({ reducedMotion: "reduce" });
    }

    /** Returns a reading of the pitch after each move of the map from now on. */
    async watchMapPitches(): Promise<() => Promise<number[]>> {
        return watchMapPitches(this.#page);
    }

    /**
     * To be called before the page is loaded. Holds back the basemap's style, and returns what lets it through: until
     * then the page has its deck and no basemap.
     */
    async holdBasemapStyle(): Promise<() => void> {
        const held = new EventEmitter();
        const released = once(held, "release");
        await this.#page.route("**/styles/dark", async (route) => {
            await released;
            // On to the route of the context, which answers from the saved file.
            await route.fallback();
        });
        return () => {
            held.emit("release");
        };
    }

    /** The legend's button that shows or hides the Vehicles of one Mode. */
    findModeToggle(name: string): Locator {
        return this.#page.getByRole("list", { name: "Modes" }).getByRole("button", { name, exact: true });
    }

    /** Whether the 3D buildings are drawn, or null without their layer. */
    async readBuildingsVisible(): Promise<boolean | null> {
        return readBuildingsVisible(this.#page);
    }

    /** Loads the page without waiting for its data. */
    async load(): Promise<void> {
        await this.#page.goto("/");
    }

    /** Opens the console, waits for the answer to its stream request and returns that answer's status. */
    async open(path = "/"): Promise<number> {
        const stream = this.#page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
            timeout: FIRST_LOAD_TIMEOUT_MS,
        });
        await this.#page.goto(path);
        return (await stream).status();
    }

    getOrigin(): string {
        return new URL(this.#page.url()).origin;
    }

    findHeading(name: string): Locator {
        return this.#page.getByRole("heading", { name });
    }

    findMapText(text: string): Locator {
        return this.#map.getByText(text);
    }

    /** Text anywhere on the page: what lies over the map is no part of its region. */
    findText(text: string): Locator {
        return this.#page.getByText(text);
    }

    findButton(name: string): Locator {
        return this.#page.getByRole("button", { name, exact: true });
    }

    /** Types a Helsinki time into "Go to", which is on screen, and goes nowhere. */
    async typeGoToTime(time: string): Promise<void> {
        await this.#page.getByLabel(TIME_FIELD_LABEL).fill(time);
    }

    async readGoToTime(): Promise<string> {
        return this.#page.getByLabel(TIME_FIELD_LABEL).inputValue();
    }

    /** Puts the focus where the next Tab goes to the first tab stop of the page. */
    async moveFocusToPageStart(): Promise<void> {
        await this.#page.evaluate(() => {
            document.body.tabIndex = -1;
            document.body.focus();
            document.body.removeAttribute("tabindex");
        });
    }

    findLink(name: string): Locator {
        return this.#page.getByRole("link", { name });
    }

    async readMapBox() {
        return this.#map.boundingBox();
    }

    async readLinkBox(name: string) {
        return this.findLink(name).boundingBox();
    }

    async readTextBox(text: string) {
        return this.findText(text).boundingBox();
    }

    async readLegendBox() {
        return this.#page.getByRole("list", { name: "Modes" }).boundingBox();
    }

    /** The boxes of every button, slider and field, and of the legend. */
    async readControlBoxes() {
        const controls = [
            ...(await this.#page.getByRole("button").all()),
            ...(await this.#page.getByRole("slider").all()),
            ...(await this.#page.getByRole("combobox").all()),
            ...(await this.#page.getByLabel(TIME_FIELD_LABEL).all()),
            this.#page.getByRole("list", { name: "Modes" }),
        ];
        return Promise.all(controls.map((control) => control.boundingBox()));
    }

    /** The moment the time readout shows, such as `Fri 11 Dec, 14:32:07`. */
    async readTimeReadout(): Promise<string> {
        return (await this.#page.getByRole("region", { name: "Time" }).getByText(READOUT).textContent()) ?? "";
    }

    /** Moves the keyboard focus to the time track by Tab, as a visitor without a pointer gets there. */
    async tabToTimeTrack(): Promise<void> {
        // Well over the stops before it.
        for (let presses = 0; presses < 20; presses += 1) {
            await this.#page.keyboard.press("Tab");
            if (await this.timeTrack.evaluate((input) => input === document.activeElement)) {
                return;
            }
        }
        throw new Error("Tab does not reach the time track");
    }

    async pressKey(key: string): Promise<void> {
        await this.#page.keyboard.press(key);
    }

    /** Opens "Go to" on the phone's arrangement, where the readout hides it. */
    async openGoTo(): Promise<void> {
        await this.#page.getByRole("button", { name: /Go to a time$/ }).click();
    }

    /**
     * Takes the cursor to a moment with "Go to", which is on screen: a day of the list, such as "Today", and a
     * Helsinki time `HH:MM:SS`.
     */
    async goTo(day: string, time: string): Promise<void> {
        await this.#goToDay(this.#page.getByRole("option", { name: day, exact: true }), time);
    }

    /** As `goTo`, on the last day of the list. */
    async goToOldestDay(time: string): Promise<void> {
        await this.#goToDay(this.#page.getByRole("option").last(), time);
    }

    async #goToDay(option: Locator, time: string): Promise<void> {
        await this.#page.getByRole("combobox", { name: "Day" }).click();
        await option.click();
        await this.#page.getByLabel(TIME_FIELD_LABEL).fill(time);
        await this.#page.getByRole("button", { name: "Go", exact: true }).click();
    }

    /**
     * The element the page returns at the point, as `tag#id.class:link` when it is a link or inside one and
     * `tag#id.class:other` when it is not, or `none`.
     */
    async describeElementAt(x: number, y: number): Promise<string> {
        return this.#page.evaluate(
            (point) => {
                const element = document.elementFromPoint(point.x, point.y);
                if (!element) {
                    return "none";
                }
                const name = `${element.tagName.toLowerCase()}#${element.id}.${element.className}`;
                return `${name}:${element.closest("a") ? "link" : "other"}`;
            },
            { x, y },
        );
    }

    /** The seconds the "last data" label counts, once it counts any. */
    async readSecondsSinceLastData(): Promise<number> {
        const text = await this.#page.getByText(SECONDS_SINCE_DATA).textContent();
        return Number(SECONDS_SINCE_DATA.exec(text ?? "")?.[1]);
    }

    /** The seconds the "last data" label counts, or null while it says there is no data yet. */
    async readSecondsSinceLastDataIfAny(): Promise<number | null> {
        const match = SECONDS_SINCE_DATA.exec((await this.lastDataLabel.textContent()) ?? "");
        return match ? Number(match[1]) : null;
    }

    /** Resolves once a lookup of a past moment is answered with its picture. Call it before what brings the answer. */
    async waitForAnsweredLookup(timeoutMs: number): Promise<void> {
        await this.#page.waitForResponse((response) => response.url().includes(LOOKUP_PATH) && response.ok(), {
            timeout: timeoutMs,
        });
    }

    /**
     * The newest Recording gap of at least `shortestMs` that console-server lists, asked by the test's own request.
     * Throws when it lists none.
     */
    async fetchNewestRecordingGap(shortestMs: number): Promise<{ startMs: number; endMs: number }> {
        const response = await this.#page.request.get(new URL(HISTORY_PATH, API_ORIGIN).href);
        const { gaps } = (await response.json()) as { gaps: { start_time: string; end_time: string }[] };
        const gap = gaps
            .map((listed) => ({ startMs: Date.parse(listed.start_time), endMs: Date.parse(listed.end_time) }))
            .filter(({ startMs, endMs }) => endMs - startMs >= shortestMs)
            .at(-1);
        if (isNil(gap)) {
            throw new Error(`no Recording gap of ${String(shortestMs)} ms is listed`);
        }
        return gap;
    }

    /** Resolves once the page's reading of the recording history is answered. Call it before the page is opened. */
    async waitForRecordingHistory(timeoutMs: number): Promise<void> {
        await this.#page.waitForResponse(
            (response) => new URL(response.url()).pathname === HISTORY_PATH && response.ok(),
            { timeout: timeoutMs },
        );
    }

    /** Returns the list that the moment of every lookup the page sends from now on is added to. */
    collectLookupMoments(): number[] {
        const moments: number[] = [];
        this.#page.on("request", (request) => {
            const url = new URL(request.url());
            if (url.pathname === LOOKUP_PATH) {
                moments.push(Date.parse(url.searchParams.get("at") ?? ""));
            }
        });
        return moments;
    }

    /** Presses one of the time section's buttons, found by the words of its name, such as "Back 10 seconds". */
    async pressTimeButton(name: string): Promise<void> {
        await this.#page.getByRole("region", { name: "Time" }).getByRole("button", { name }).click();
    }

    /** Presses a button of a panel over the map. */
    async pressPanelButton(name: string | RegExp): Promise<void> {
        await this.#page.getByRole("button", { name }).click();
    }

    /** Resolves once everything that moves only for a while has stopped, such as a panel coming in. */
    async waitForFiniteAnimations(): Promise<void> {
        await this.#page.evaluate(async () => {
            const finite = document
                .getAnimations()
                .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity);
            await Promise.all(finite.map((animation) => animation.finished));
        });
    }

    async readLatencyText(): Promise<string | null> {
        return this.latencyMeter.textContent();
    }

    async readMapView() {
        return readMapView(this.#page);
    }

    /** The ids of the map's layers in drawing order, or null while the map is not there. */
    async readLayerIds(): Promise<string[] | null> {
        return readLayerIds(this.#page);
    }

    async readTrails(): Promise<DrawnTrail[] | null> {
        return readMapTrails(this.#page);
    }

    async readHaltRings(): Promise<DrawnHaltRing[] | null> {
        return readHaltRings(this.#page, "halts");
    }

    async readPastHaltRings(): Promise<DrawnHaltRing[] | null> {
        return readHaltRings(this.#page, "past-halts");
    }

    /** The span of playhead times that past halts are shown for, as `[from, to]`, or null without their layer. */
    async readPastHaltSpan(): Promise<[number, number] | null> {
        return readPastHaltSpan(this.#page);
    }

    async setTrailSeconds(seconds: number): Promise<void> {
        await this.#page.getByRole("slider", { name: "Trail" }).fill(String(seconds));
    }

    /** Returns the list that every error the page throws from now on is added to. */
    collectPageErrors(): string[] {
        const errors: string[] = [];
        this.#page.on("pageerror", (error) => errors.push(error.message));
        return errors;
    }

    /** Lets the page run for a fixed time, to see that something does not happen: an absence has no event to wait for. */
    async observeFor(milliseconds: number): Promise<void> {
        await this.#page.waitForTimeout(milliseconds);
    }

    /** Returns the list that the text of every console message from now on, of one type or of any, is added to. */
    collectConsoleTexts(type?: "error" | "warning"): string[] {
        const texts: string[] = [];
        this.#page.on("console", (message) => {
            if (isNil(type) || message.type() === type) {
                texts.push(message.text());
            }
        });
        return texts;
    }

    /** Returns the lists that each worker started from now on, and what it logs, are added to. */
    collectWorkers(): { urls: string[]; consoleTexts: string[] } {
        const urls: string[] = [];
        const consoleTexts: string[] = [];
        this.#page.on("worker", (worker) => {
            urls.push(worker.url());
            worker.on("console", (message) => consoleTexts.push(message.text()));
        });
        return { urls, consoleTexts };
    }

    /**
     * To be called before the page is loaded. Returns a reading of the Content-Security-Policy violations of
     * the page, each as its directive and the URI it blocked.
     */
    async watchPolicyViolations(): Promise<() => Promise<string[]>> {
        await this.#page.addInitScript(() => {
            const violations: string[] = [];
            (window as unknown as RecordingWindow).__violations = violations;
            document.addEventListener("securitypolicyviolation", (event) => {
                violations.push(`${event.violatedDirective} blocked ${event.blockedURI}`);
            });
        });
        return () => this.#page.evaluate(() => (window as unknown as RecordingWindow).__violations);
    }

    /**
     * To be called before the page is loaded. Returns a reading of every shader source the page has handed to
     * WebGL, collected by a test-only wrapper.
     */
    async watchShaderSources(): Promise<() => Promise<string[]>> {
        await this.#page.addInitScript(() => {
            const sources: string[] = [];
            (window as unknown as RecordingWindow).__shaderSources = sources;
            for (const context of [WebGL2RenderingContext, WebGLRenderingContext]) {
                // Read through Reflect: it is called below with the context as `this`, so a direct read is an unbound method.
                const original = Reflect.get(context.prototype, "shaderSource");
                context.prototype.shaderSource = function (shader: WebGLShader, source: string) {
                    sources.push(source);
                    original.call(this, shader, source);
                };
            }
        });
        return () => this.#page.evaluate(() => (window as unknown as RecordingWindow).__shaderSources);
    }

    async takeScreenshot(path: string): Promise<void> {
        await this.#page.screenshot({ path });
    }

    /**
     * Presses Tab until the focus has been in `count` places, and returns them. Presses that stay in one, as between
     * the parts of a time field, which are as many as the browser's locale writes, count once; no more than a few of
     * those are spent, so fewer places than asked for are returned when Tab stops moving.
     */
    async tabThroughStops(count: number): Promise<FocusedStop[]> {
        const stops: FocusedStop[] = [];
        for (let press = 0; press < count + MOST_EXTRA_PRESSES && stops.length < count; press += 1) {
            await this.#page.keyboard.press("Tab");
            const next = await this.readFocus();
            if (next.stop !== stops.at(-1)?.stop) {
                stops.push(next);
            }
        }
        return stops;
    }

    // Two of the stops are third-party elements with no role or name of their own to select them by.
    async readFocus(): Promise<FocusedStop> {
        return this.#page.evaluate(async () => {
            const element = document.activeElement as HTMLElement;
            // A slider's focus is on an input nothing shows: its ring is drawn on the thumb around it.
            const drawn = (element.matches("input[type=range]") ? element.parentElement : element) ?? element;
            // A control may ease its outline's colour in, so the outline is read once that has ended.
            await Promise.all(drawn.getAnimations().map((animation) => animation.finished));
            const style = getComputedStyle(drawn);
            const names: [string, string][] = [
                [".deck-events-root", "deck-events-root"],
                [".maplibregl-canvas", "map canvas"],
                // Its words are the moment, which changes.
                ['[aria-label$="Go to a time"]', "time readout"],
                // Named by what they do: their words differ between the two sizes.
                ['[aria-label^="Tactical map"]', "Tactical map"],
                ['[aria-label="Hide interface"]', "Hide interface"],
                ['[aria-label="Show interface"]', "Show interface"],
            ];
            const name = names.find(([selector]) => element.matches(selector))?.[1];
            // A field or a list has no words of its own that name it.
            const words = element.matches("input, [role=combobox]")
                ? element.getAttribute("aria-label")
                : element.textContent;
            /*
             * An ancestor that hides its overflow cuts off an outline reaching past it, and the computed style
             * stays the same. Not seen here: an outline covered by something drawn over it.
             */
            const box = drawn.getBoundingClientRect();
            const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
            let isOutlineClipped = false;
            for (let parent = drawn.parentElement; parent; parent = parent.parentElement) {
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
                stop: name ?? words,
                isFocusVisible: element.matches(":focus-visible"),
                hasOutline: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0,
                outlineColour: style.outlineColor,
                isOutlineClipped,
                isOutlineInWindow:
                    box.left - reach >= 0 &&
                    box.top - reach >= 0 &&
                    box.right + reach <= window.innerWidth &&
                    box.bottom + reach <= window.innerHeight,
            };
        });
    }

    /** Runs axe over the page with the rules that carry one of the tags. */
    async scanAccessibility(tags: string[]) {
        return new AxeBuilder({ page: this.#page }).withTags(tags).analyze();
    }
}
