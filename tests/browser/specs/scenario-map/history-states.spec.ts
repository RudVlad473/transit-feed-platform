import {
    createFreshVehicles,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { expectNoViolations } from "../../dsl/console/accessibility";
import { openConsole, waitForTrail } from "../../dsl/console/console";
import { PICTURE_TIMEOUT_MS, readNewestPoint, waitForQuiet } from "../../dsl/console/history";
import { createMovedVehicleReports } from "../../dsl/feed/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * The moments that have no picture: one not recorded yet, one in a Recording gap, one before the history. Each is
 * reached against the real server, and the page says which it is. The panels' texts are held by their stories, since
 * the times of a gap differ from run to run.
 */

test.describe.configure({ retries: 0 });

const WAITING_HEADING = "The history is not answering yet";
const GAP_HEADING = "This moment falls in a gap in the recording";
const BEFORE_HISTORY_HEADING = "This is before history begins";

// Long enough that steps of 10 s land well inside it.
const SHORTEST_GAP_MS = 90_000;

// The page has one arrangement from 1152px and another below it, where the gap's second button is shorter.
const SIZES = [
    { name: "on a desktop", viewport: { width: 1280, height: 720 }, resumes: /^Data resumes, \d\d:\d\d:\d\d$/ },
    { name: "on a phone", viewport: { width: 390, height: 844 }, resumes: /^Resumes, \d\d:\d\d:\d\d$/ },
];

/** The presses of the back buttons that move a live cursor to the moment, to within 10 s. */
const createStepsBackTo = (momentMs: number): string[] => {
    const secondsBack = Math.floor((Date.now() - momentMs) / 1000);
    return [
        ...Array<string>(Math.floor(secondsBack / 3600)).fill("Back 1 hour"),
        ...Array<string>(Math.floor((secondsBack % 3600) / 60)).fill("Back 1 minute"),
        ...Array<string>(Math.floor((secondsBack % 60) / 10)).fill("Back 10 seconds"),
    ];
};

test("a moment not recorded yet says so, and its picture comes with nothing pressed", async ({
    consolePage,
}, testInfo) => {
    // Measured 24 s to 78 s on nonprod (2026-12-26): 12 s of quiet, then up to a minute until the archive commits.
    test.setTimeout(150_000);
    const [sentinel, moved] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(moved);
    const panel = consolePage.findHeading(WAITING_HEADING);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));
    await waitForQuiet(consolePage);

    // Nothing this new is recorded yet, so this moment is refused at first.
    await consolePage.pressTimeButton("Back 10 seconds");
    await expect(panel).toBeVisible();
    // Published after the refusal, so only a lookup asked again can answer with this Vehicle.
    await publishScenario(testInfo, { messages: createMovedVehicleReports(moved) });

    // Looked at after the panel has gone: until then a map that stayed live could show the first place for a moment.
    await expect(panel).toBeHidden({ timeout: PICTURE_TIMEOUT_MS });
    await expect
        .poll(() => readNewestPoint(consolePage, key), { message: "the Vehicle where it was at the moment" })
        .toEqual([24.946, 60.1704]);
    await consolePage.pressTimeButton("Back to live");
    await expect.poll(() => readNewestPoint(consolePage, key)).toEqual([24.946, 60.1724]);
});

for (const { name, viewport, resumes } of SIZES) {
    test.describe(name, () => {
        test.use({ viewport });

        test("a moment in a Recording gap says so over an empty map, asks for nothing and leads on", async ({
            consolePage,
        }, testInfo) => {
            // The newest one, which takes the fewest presses to reach; nonprod's quiet test broker leaves many.
            const gap = await consolePage.fetchNewestRecordingGap(SHORTEST_GAP_MS);
            const [sentinel] = createFreshVehicles(1) as [Vehicle];
            const panel = consolePage.findHeading(GAP_HEADING);
            const lookupMoments = consolePage.collectLookupMoments();
            const historyRead = consolePage.waitForRecordingHistory(PICTURE_TIMEOUT_MS);
            await openConsole(consolePage);
            await historyRead;
            await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
            await waitForTrail(consolePage, getVehicleKey(sentinel));

            for (const button of createStepsBackTo((gap.startMs + gap.endMs) / 2)) {
                await consolePage.pressTimeButton(button);
            }

            await expect(panel).toBeVisible();
            await expect.poll(() => consolePage.readTrails()).toEqual([]);
            // Well over the 250 ms a selection stands still before it is asked.
            await consolePage.observeFor(2000);
            expect(lookupMoments.filter((atMs) => atMs > gap.startMs && atMs < gap.endMs)).toEqual([]);
            await consolePage.waitForFiniteAnimations();
            await expectNoViolations(consolePage, testInfo, "axe-gap-panel");

            await consolePage.pressPanelButton(resumes);

            await expect(panel).toBeHidden();
            // The pressed button is gone with its panel.
            await expect(consolePage.timeTrack).toBeFocused();
        });
    });
}

test("a day before the history says so, and leads to where the history starts", async ({ consolePage }) => {
    const panel = consolePage.findHeading(BEFORE_HISTORY_HEADING);
    await openConsole(consolePage);

    // Seven days are kept, so the midnight that begins the oldest day offered is always before them.
    await consolePage.goToOldestDay("00:00:00");

    await expect(panel).toBeVisible();
    await consolePage.pressPanelButton("Go to start of history");
    await expect(panel).toBeHidden();
});
