import { useShallow } from "zustand/react/shallow";

import { BeforeHistoryPanel } from "./before-history-panel";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { useCursorStore } from "./cursor-store";
import { GapPanel } from "./gap-panel";
import type { CursorMove } from "./move-cursor";
import { PanelPlace } from "./panel-place";
import { useCursorStatus } from "./use-cursor-status";
import { WaitingPanel } from "./waiting-panel";

export type PastPanelProps = {
    readonly readNowMs: () => number;
    /** A panel's button moved the cursor, and is gone with its panel. */
    readonly onMoved: () => void;
};

/** The panel of a past moment without a picture: nothing while the moment is shown, first asked for, or live. */
export const PastPanel = ({ readNowMs, onMoved }: PastPanelProps) => {
    const status = useCursorStatus();
    const { move, returnToLive } = useCursorStore(
        useShallow((state) => ({ move: state.move, returnToLive: state.returnToLive })),
    );
    const moveBy = (asked: CursorMove) => {
        move(asked, readNowMs());
        onMoved();
    };

    switch (status.kind) {
        case CURSOR_STATUS.GAP: {
            return (
                <PanelPlace isHatched={true}>
                    <GapPanel
                        startMs={status.startMs}
                        endMs={status.endMs}
                        onGoTo={(atMs) => {
                            moveBy({ kind: CURSOR_MOVE.TO, atMs });
                        }}
                    />
                </PanelPlace>
            );
        }
        case CURSOR_STATUS.BEFORE_HISTORY: {
            return (
                <PanelPlace isHatched={true}>
                    <BeforeHistoryPanel
                        startMs={status.startMs}
                        onGoToStart={() => {
                            moveBy({ kind: CURSOR_MOVE.START });
                        }}
                    />
                </PanelPlace>
            );
        }
        case CURSOR_STATUS.WAITING: {
            return (
                <PanelPlace isHatched={false}>
                    <WaitingPanel
                        onBackToLive={() => {
                            returnToLive();
                            onMoved();
                        }}
                    />
                </PanelPlace>
            );
        }
        case CURSOR_STATUS.LIVE:
        case CURSOR_STATUS.LOADING:
        case CURSOR_STATUS.SHOWN: {
            return null;
        }
    }
};
