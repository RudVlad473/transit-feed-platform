import { useShallow } from "zustand/react/shallow";

import { BeforeHistoryPanel } from "./before-history-panel";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { useCursorStore } from "./cursor-store";
import { GapPanel } from "./gap-panel";
import type { CursorMove } from "./move-cursor";
import { PanelPlace } from "./panel-place";
import { UnrecordedPanel } from "./unrecorded-panel";
import { useCursorStatus } from "./use-cursor-status";
import { WaitingPanel } from "./waiting-panel";

export type PastPanelProps = {
    readonly readNowMs: () => number;
    /** The panel that was pressed or held the focus is going: its button moved the cursor, or an answer came. */
    readonly onFocusLost: () => void;
};

/** The panel of a past moment without a picture: nothing while the moment is shown, first asked for, or live. */
export const PastPanel = ({ readNowMs, onFocusLost }: PastPanelProps) => {
    const status = useCursorStatus();
    const { move, returnToLive } = useCursorStore(
        useShallow((state) => ({ move: state.move, returnToLive: state.returnToLive })),
    );
    const moveBy = (asked: CursorMove) => {
        move(asked, readNowMs());
        onFocusLost();
    };
    const handleFocusLost = () => {
        onFocusLost();
    };

    // Each kind's place is keyed by it, so that one panel taking another's place is the first one going.
    switch (status.kind) {
        case CURSOR_STATUS.GAP: {
            return (
                <PanelPlace key={status.kind} isHatched={true} onFocusLost={handleFocusLost}>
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
        case CURSOR_STATUS.UNRECORDED: {
            return (
                <PanelPlace key={status.kind} isHatched={true} onFocusLost={handleFocusLost}>
                    <UnrecordedPanel
                        sinceMs={status.sinceMs}
                        onGoTo={(atMs) => {
                            moveBy({ kind: CURSOR_MOVE.TO, atMs });
                        }}
                    />
                </PanelPlace>
            );
        }
        case CURSOR_STATUS.BEFORE_HISTORY: {
            return (
                <PanelPlace key={status.kind} isHatched={true} onFocusLost={handleFocusLost}>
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
                <PanelPlace key={status.kind} isHatched={false} onFocusLost={handleFocusLost}>
                    <WaitingPanel
                        onBackToLive={() => {
                            returnToLive();
                            onFocusLost();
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
