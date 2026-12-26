import { describe, expect, test } from "vitest";

import { createModeFilter } from "./filter-by-mode";
import { type LegendMode } from "./legend-mode";
import { type FrameSource } from "./select-frame-source";

const createTrail = (key: string, mode: string) => ({ key, mode, path: [], eventSeconds: [] });
const createRing = (key: string, mode: string) => ({
    key,
    mode,
    position: [24.9, 60.1] as const,
    startSeconds: 0,
    endSeconds: 1,
});

/** One trail, one ring and one past ring of a Vehicle of each of the given Modes, keyed by the Mode. */
const createSource = (...modes: readonly string[]): FrameSource => ({
    trails: modes.map((mode) => createTrail(mode, mode)),
    haltRings: modes.map((mode) => createRing(mode, mode)),
    pastHaltRings: modes.map((mode) => createRing(mode, mode)),
    playheadSeconds: 12,
});

const readKeys = ({ trails, haltRings, pastHaltRings }: FrameSource) => ({
    trails: trails.map(({ key }) => key),
    haltRings: haltRings.map(({ key }) => key),
    pastHaltRings: pastHaltRings.map(({ key }) => key),
});

const hide = (...modes: readonly LegendMode[]): ReadonlySet<LegendMode> => new Set(modes);

describe("createModeFilter", () => {
    test("gives the arrays it was given, by identity, while nothing is hidden", () => {
        const filterByMode = createModeFilter();
        const source = createSource("bus", "tram");

        const shown = filterByMode(source, hide());

        expect(shown.trails).toBe(source.trails);
        expect(shown.haltRings).toBe(source.haltRings);
        expect(shown.pastHaltRings).toBe(source.pastHaltRings);
        expect(shown.playheadSeconds).toBe(12);
    });

    test("leaves out the trail, ring and past ring of a hidden Mode and keeps the others", () => {
        const filterByMode = createModeFilter();

        const shown = filterByMode(createSource("bus", "tram"), hide("tram"));

        expect(readKeys(shown)).toEqual({ trails: ["bus"], haltRings: ["bus"], pastHaltRings: ["bus"] });
    });

    // A new array on every frame would make deck.gl upload the whole map's data again each time.
    test("gives the same arrays by identity when asked again with the same ones", () => {
        const filterByMode = createModeFilter();
        const source = createSource("bus", "tram");
        const hidden = hide("tram");
        const first = filterByMode(source, hidden);

        const second = filterByMode(source, hidden);

        expect(second.trails).toBe(first.trails);
        expect(second.haltRings).toBe(first.haltRings);
        expect(second.pastHaltRings).toBe(first.pastHaltRings);
    });

    test("filters new arrays anew, and the same arrays anew for another choice", () => {
        const filterByMode = createModeFilter();
        const source = createSource("bus", "tram");
        const hidden = hide("tram");
        filterByMode(source, hidden);

        const later = filterByMode(createSource("tram", "train"), hidden);
        // A past view asks with the same arrays on every frame, so only the choice changes there.
        filterByMode(source, hidden);
        const chosenAgain = filterByMode(source, hide("bus"));

        expect(readKeys(later).trails).toEqual(["train"]);
        expect(readKeys(chosenAgain).trails).toEqual(["tram"]);
    });

    test("hides under Other the Modes the legend has no entry for, and no other", () => {
        const filterByMode = createModeFilter();

        const shown = filterByMode(createSource("bus", "robotaxi", "ferry"), hide("other"));

        expect(readKeys(shown).trails).toEqual(["bus", "ferry"]);
    });

    test("leaves nothing when all six entries are hidden", () => {
        const filterByMode = createModeFilter();
        const source = createSource("bus", "tram", "train", "metro", "ferry", "robotaxi");

        const shown = filterByMode(source, hide("bus", "tram", "train", "metro", "ferry", "other"));

        expect(readKeys(shown)).toEqual({ trails: [], haltRings: [], pastHaltRings: [] });
    });
});
