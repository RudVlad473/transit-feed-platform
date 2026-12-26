import type { HaltRing, VehicleTrail } from "@/entities/vehicle";

import { type LegendMode, toLegendMode } from "./legend-mode";
import { type FrameSource } from "./select-frame-source";

/*
 * Remembers what it last gave for one kind of array: a new array on every frame would make deck.gl upload the whole
 * map's data again each time.
 */
const createKeeper = <Item extends { readonly mode: string }>() => {
    let lastItems: readonly Item[] | null = null;
    let lastHidden: ReadonlySet<LegendMode> | null = null;
    let kept: readonly Item[] = [];

    return (items: readonly Item[], hiddenModes: ReadonlySet<LegendMode>): readonly Item[] => {
        if (items !== lastItems || hiddenModes !== lastHidden) {
            lastItems = items;
            lastHidden = hiddenModes;
            kept = hiddenModes.size === 0 ? items : items.filter(({ mode }) => !hiddenModes.has(toLegendMode(mode)));
        }

        return kept;
    };
};

/**
 * A frame's source without the Vehicles of the hidden legend entries. `hiddenModes` is replaced and never changed in
 * place: the same set is taken to hide the same Modes.
 */
export const createModeFilter = () => {
    const keepTrails = createKeeper<VehicleTrail>();
    const keepHaltRings = createKeeper<HaltRing>();
    const keepPastHaltRings = createKeeper<HaltRing>();

    return (source: FrameSource, hiddenModes: ReadonlySet<LegendMode>): FrameSource => ({
        trails: keepTrails(source.trails, hiddenModes),
        haltRings: keepHaltRings(source.haltRings, hiddenModes),
        pastHaltRings: keepPastHaltRings(source.pastHaltRings, hiddenModes),
        playheadSeconds: source.playheadSeconds,
    });
};
