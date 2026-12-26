import { isEqual, isNil } from "es-toolkit";

import { type PastMoment, SNAPSHOT_OUTCOME, type SnapshotOutcome } from "@/entities/vehicle";

import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { LOOKUP_EVENT_KIND } from "./lookup-event-kind";
import { LOOKUP_TIMING } from "./lookup-timing";
import type { CursorStatus } from "./resolve-cursor-status";

export type LookupSchedule = {
    /** The past moment there is something to ask of; null when there is none. */
    readonly selected: PastMoment | null;
    /** The moment whose lookup is under way, which the cursor may have left since. */
    readonly running: PastMoment | null;
    /** From when the selected moment may be asked; null when nothing is left to ask for it. */
    readonly waitingUntilMs: number | null;
    /** How often the selected moment has been refused. */
    readonly refusals: number;
};

export type LookupEvent =
    | { readonly kind: typeof LOOKUP_EVENT_KIND.SELECTED; readonly moment: PastMoment | null; readonly nowMs: number }
    | { readonly kind: typeof LOOKUP_EVENT_KIND.ELAPSED; readonly nowMs: number }
    | { readonly kind: typeof LOOKUP_EVENT_KIND.ANSWERED; readonly outcome: SnapshotOutcome; readonly nowMs: number };

/** The schedule after an event, and what is to be done now. */
export type LookupStep = {
    readonly schedule: LookupSchedule;
    /** The moment to look up now. */
    readonly ask: PastMoment | null;
    /** When to send the next `elapsed` event. */
    readonly wakeAtMs: number | null;
    /** An answer for the selected moment. */
    readonly outcome: SnapshotOutcome | null;
};

export const IDLE_SCHEDULE: LookupSchedule = { selected: null, running: null, waitingUntilMs: null, refusals: 0 };

/**
 * The moment there is something to ask of: none while live, once the picture has come, or where nothing was recorded.
 */
export const selectLookupMoment = (target: CursorTarget, status: CursorStatus): PastMoment | null => {
    const isUnanswered = status.kind === CURSOR_STATUS.LOADING || status.kind === CURSOR_STATUS.WAITING;
    if (!isUnanswered || target.kind !== CURSOR_KIND.PAST) {
        return null;
    }
    return "atMs" in target ? { atMs: target.atMs } : { localTime: target.localTime };
};

/** Asks the selected moment if its wait is over and nothing is under way, else says when to look again. */
const resolveStep = (schedule: LookupSchedule, nowMs: number, outcome: SnapshotOutcome | null = null): LookupStep => {
    const { selected, running, waitingUntilMs } = schedule;
    if (isNil(selected) || isNil(waitingUntilMs) || !isNil(running)) {
        return { schedule, ask: null, wakeAtMs: null, outcome };
    }
    if (nowMs < waitingUntilMs) {
        return { schedule, ask: null, wakeAtMs: waitingUntilMs, outcome };
    }
    return {
        schedule: { ...schedule, running: selected, waitingUntilMs: null },
        ask: selected,
        wakeAtMs: null,
        outcome,
    };
};

const applySelection = (schedule: LookupSchedule, moment: PastMoment | null, nowMs: number): LookupStep => {
    // By value: the same moment is selected again whenever something else about the cursor changes.
    if (isEqual(moment, schedule.selected)) {
        return resolveStep(schedule, nowMs);
    }
    // A new selection owes nothing to the wait or the refusals of the one before it.
    const waitingUntilMs = isNil(moment) ? null : nowMs + LOOKUP_TIMING.SETTLE_MS;
    return resolveStep({ selected: moment, running: schedule.running, waitingUntilMs, refusals: 0 }, nowMs);
};

const applyAnswer = (schedule: LookupSchedule, outcome: SnapshotOutcome, nowMs: number): LookupStep => {
    const idle = { ...schedule, running: null };
    if (!isEqual(schedule.running, schedule.selected)) {
        return resolveStep(idle, nowMs);
    }
    if (outcome.kind === SNAPSHOT_OUTCOME.TRY_AGAIN) {
        const refused = { ...idle, waitingUntilMs: nowMs + outcome.retryAfterMs, refusals: idle.refusals + 1 };
        return resolveStep(refused, nowMs, outcome);
    }
    return resolveStep({ ...idle, waitingUntilMs: null, refusals: 0 }, nowMs, outcome);
};

/**
 * The rules of the lookups: one at a time, the newest selection next, and a refused moment asked again for as long
 * as it stays selected.
 */
export const applyLookupEvent = (schedule: LookupSchedule, event: LookupEvent): LookupStep => {
    switch (event.kind) {
        case LOOKUP_EVENT_KIND.SELECTED: {
            return applySelection(schedule, event.moment, event.nowMs);
        }
        case LOOKUP_EVENT_KIND.ELAPSED: {
            return resolveStep(schedule, event.nowMs);
        }
        case LOOKUP_EVENT_KIND.ANSWERED: {
            return applyAnswer(schedule, event.outcome, event.nowMs);
        }
    }
};
