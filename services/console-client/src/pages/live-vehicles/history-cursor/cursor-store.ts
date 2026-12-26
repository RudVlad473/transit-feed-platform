import { isEqual, isNil } from "es-toolkit";
import { create } from "zustand";

import { type PastPicture, SNAPSHOT_OUTCOME, type SnapshotOutcome } from "@/entities/vehicle";

import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { type CursorMove, moveCursor } from "./move-cursor";
import { useRecordingHistoryStore } from "./recording-history-store";
import type { CursorAnswer } from "./resolve-cursor-status";

type CursorStore = {
    readonly target: CursorTarget;
    /** The last picture answered since the cursor left live, with its moment; null while live and before one. */
    readonly picture: PastPicture | null;
    readonly answer: CursorAnswer;
    /** How often the moment the cursor is at has been refused. */
    readonly refusals: number;
    /**
     * Drops the held picture, for a moment nothing was recorded at: the map is empty there, and must not show that
     * picture again while the next moment is asked.
     */
    readonly dropPicture: () => void;
    /** Moves the cursor as `moveCursor` says, against the history read last. */
    readonly move: (move: CursorMove, serverNowMs: number) => void;
    readonly returnToLive: () => void;
    /** Takes the answer for the moment the cursor is at. */
    readonly receiveOutcome: (outcome: SnapshotOutcome, refusals: number) => void;
};

// One object, so that a return to live while live changes nothing for a subscriber.
const LIVE = { target: { kind: CURSOR_KIND.LIVE }, picture: null, answer: null, refusals: 0 } as const;

export const useCursorStore = create<CursorStore>()((set) => ({
    ...LIVE,
    dropPicture: () => {
        set((state) => {
            if (isNil(state.picture)) {
                return state;
            }
            return { picture: null, answer: state.answer === SNAPSHOT_OUTCOME.PICTURE ? null : state.answer };
        });
    },
    move: (move, serverNowMs) => {
        set((state) => {
            const historyStartMs = useRecordingHistoryStore.getState().history?.historyStartMs ?? null;
            const target = moveCursor(state.target, move, { serverNowMs, historyStartMs });
            // A move to where the cursor already is keeps the answer it has.
            if (isEqual(target, state.target)) {
                return state;
            }
            return target.kind === CURSOR_KIND.LIVE ? LIVE : { target, answer: null, refusals: 0 };
        });
    },
    returnToLive: () => {
        set(LIVE);
    },
    receiveOutcome: (outcome, refusals) => {
        switch (outcome.kind) {
            // Only a browser clock running ahead before the first clock sample asks for the future.
            case SNAPSHOT_OUTCOME.IN_THE_FUTURE: {
                set(LIVE);
                return;
            }
            case SNAPSHOT_OUTCOME.PICTURE: {
                set((state) => ({
                    // The answer to a typed time names its instant. An answered moment is not asked again.
                    target:
                        "localTime" in state.target
                            ? { kind: CURSOR_KIND.PAST, atMs: outcome.picture.atMs }
                            : state.target,
                    picture: outcome.picture,
                    answer: outcome.kind,
                    refusals,
                }));
                return;
            }
            case SNAPSHOT_OUTCOME.BEFORE_HISTORY: {
                set({ answer: outcome.kind, refusals });
                return;
            }
            case SNAPSHOT_OUTCOME.TRY_AGAIN: {
                set({ refusals });
            }
        }
    },
}));
