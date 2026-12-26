import { MODE_COLOURS } from "@/shared/config";

/** An entry of the legend: a Mode the page has a colour for, or "other" for every one it has none for. */
export type LegendMode = keyof typeof MODE_COLOURS;

const hasLegendEntry = (mode: string): mode is LegendMode => Object.hasOwn(MODE_COLOURS, mode);

/** The entry a Mode of the feed stands under. The contract leaves the Mode an open set. */
export const toLegendMode = (mode: string): LegendMode => (hasLegendEntry(mode) ? mode : "other");
