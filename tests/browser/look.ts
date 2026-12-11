/*
 * Runs one probe of the console in a visible window.
 *
 * Usage: node tests/browser/look.ts <probe module> [arguments]. `mise run probe:look <probe module>` runs it
 * against nonprod. A probe module exports `probe`, which is handed the window of drivers/perf/visible-window.ts
 * and the arguments, so it holds only what differs from the next probe. Exits 1 when the probe throws or
 * the page threw.
 */
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { openVisibleWindow, type VisibleWindow } from "./drivers/perf/visible-window.ts";

type Probe = (visibleWindow: VisibleWindow, args: string[]) => Promise<void>;

const [probePath, ...probeArgs] = process.argv.slice(2);
if (!probePath) {
    console.error("usage: node tests/browser/look.ts <probe module> [arguments]");
    process.exit(2);
}
const { probe } = (await import(pathToFileURL(resolve(probePath)).href)) as { probe?: Probe };
if (!probe) {
    console.error(`look: ${probePath} exports no \`probe\``);
    process.exit(2);
}

// One folder per run, so a screenshot of an earlier run is never read as this one's.
const run = `${basename(probePath, extname(probePath))}-${new Date().toISOString().replaceAll(":", "-")}`;
const screenshotFolder = join(import.meta.dirname, "test-results", "look", run);

const visibleWindow = await openVisibleWindow(screenshotFolder);
let hasProbeFailed = false;
try {
    await probe(visibleWindow, probeArgs);
} catch (error) {
    hasProbeFailed = true;
    console.error(error);
} finally {
    await visibleWindow.close();
}

const { pageErrors } = visibleWindow;
console.log(`look: ${pageErrors.length.toString()} page error(s)`);
for (const message of pageErrors) {
    console.log(`  ${message}`);
}
console.log(`look: screenshots, if the probe took any, are in ${screenshotFolder}`);
process.exitCode = hasProbeFailed || pageErrors.length > 0 ? 1 : 0;
