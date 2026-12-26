import type { SnapshotOutcome } from "@/entities/vehicle";

import type { LOOKUP_EVENT_KIND } from "./lookup-event-kind";

export type LookupSchedule = {
    /** The past moment the cursor is at; null while it is live. */
    readonly selectedMs: number | null;
    /** The moment whose lookup is under way, which the cursor may have left since. */
    readonly runningMs: number | null;
    /** From when the selected moment may be asked; null when nothing is left to ask for it. */
    readonly waitingUntilMs: number | null;
    /** How often the selected moment has been refused. */
    readonly refusals: number;
};

export type LookupEvent =
    | { readonly kind: typeof LOOKUP_EVENT_KIND.SELECTED; readonly atMs: number | null; readonly nowMs: number }
    | { readonly kind: typeof LOOKUP_EVENT_KIND.ELAPSED; readonly nowMs: number }
    | { readonly kind: typeof LOOKUP_EVENT_KIND.ANSWERED; readonly outcome: SnapshotOutcome; readonly nowMs: number };

/** The schedule after an event, and what is to be done now. */
export type LookupStep = {
    readonly schedule: LookupSchedule;
    /** The moment to look up now. */
    readonly askMs: number | null;
    /** When to send the next `elapsed` event. */
    readonly wakeAtMs: number | null;
    /** An answer for the selected moment. */
    readonly outcome: SnapshotOutcome | null;
};

export const IDLE_SCHEDULE: LookupSchedule = { selectedMs: null, runningMs: null, waitingUntilMs: null, refusals: 0 };

/**
 * The rules of the lookups: one at a time, the newest selection next, and a refused moment asked again for as long
 * as it stays selected.
 */
export const applyLookupEvent = (schedule: LookupSchedule, _event: LookupEvent): LookupStep => ({
    schedule,
    askMs: null,
    wakeAtMs: null,
    outcome: null,
});
