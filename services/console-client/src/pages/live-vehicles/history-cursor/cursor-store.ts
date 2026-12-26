import { create } from "zustand";

import { type PastPicture, SNAPSHOT_OUTCOME, type SnapshotOutcome } from "@/entities/vehicle";

import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import type { CursorAnswer } from "./resolve-cursor-status";

type CursorStore = {
    readonly target: CursorTarget;
    /** The last picture answered since the cursor left live, with its moment; null while live and before one. */
    readonly picture: PastPicture | null;
    readonly answer: CursorAnswer;
    /** How often the moment the cursor is at has been refused. */
    readonly refusals: number;
    readonly dropPicture: () => void;
    /**
     * Moves the cursor by `stepMs`. A step from live starts at the server's present time in whole seconds, and one
     * that reaches the present returns to live.
     */
    readonly stepBy: (stepMs: number, serverNowMs: number) => void;
    readonly returnToLive: () => void;
    /** Takes the answer for the moment the cursor is at. */
    readonly receiveOutcome: (outcome: SnapshotOutcome, refusals: number) => void;
};

// One object, so that a return to live while live changes nothing for a subscriber.
const LIVE = { target: { kind: CURSOR_KIND.LIVE }, picture: null, answer: null, refusals: 0 } as const;

export const useCursorStore = create<CursorStore>()((set) => ({
    ...LIVE,
    dropPicture: () => undefined,
    stepBy: (stepMs, serverNowMs) => {
        set((state) => {
            const presentMs = Math.floor(serverNowMs / 1000) * 1000;
            const atMs = (state.target.kind === CURSOR_KIND.PAST ? state.target.atMs : presentMs) + stepMs;
            return atMs >= presentMs ? LIVE : { target: { kind: CURSOR_KIND.PAST, atMs }, refusals: 0 };
        });
    },
    returnToLive: () => {
        set(LIVE);
    },
    receiveOutcome: (outcome, refusals) => {
        // Only a browser clock running ahead before the first clock sample asks for the future.
        if (outcome.kind === SNAPSHOT_OUTCOME.IN_THE_FUTURE) {
            set(LIVE);
            return;
        }
        set(outcome.kind === SNAPSHOT_OUTCOME.PICTURE ? { picture: outcome.picture, refusals } : { refusals });
    },
}));
