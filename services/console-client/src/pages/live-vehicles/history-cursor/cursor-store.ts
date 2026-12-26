import { isNil } from "es-toolkit";
import { create } from "zustand";

import { type PastPicture, SNAPSHOT_OUTCOME, type SnapshotOutcome } from "@/entities/vehicle";

import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import type { CursorMove } from "./move-cursor";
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
    /**
     * Moves the cursor by `stepMs`. A step from live starts at the server's present time in whole seconds, and one
     * that reaches the present returns to live.
     */
    readonly stepBy: (stepMs: number, serverNowMs: number) => void;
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
    stepBy: (stepMs, serverNowMs) => {
        set((state) => {
            const presentMs = Math.floor(serverNowMs / 1000) * 1000;
            const atMs = ("atMs" in state.target ? state.target.atMs : presentMs) + stepMs;
            return atMs >= presentMs ? LIVE : { target: { kind: CURSOR_KIND.PAST, atMs }, answer: null, refusals: 0 };
        });
    },
    move: () => undefined,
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
                set({ picture: outcome.picture, answer: outcome.kind, refusals });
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
