import { isNil } from "es-toolkit";

import { Button, NoDataIcon, Panel } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { formatHelsinkiMoment } from "./format-helsinki-time";
import { PANEL_HEADINGS } from "./panel-headings";

export type BeforeHistoryPanelProps = {
    /** The first moment the history answers; null when none is known. */
    readonly startMs: number | null;
    readonly onGoToStart: () => void;
};

/** Says that the moment lies before all that is kept, and leads to where the history starts. */
export const BeforeHistoryPanel = ({ startMs, onGoToStart }: BeforeHistoryPanelProps) => {
    const size = useIsWide() ? "regular" : "touch";
    const handleClick = () => {
        onGoToStart();
    };

    return (
        <Panel
            look="history"
            eyebrow="No data recorded"
            icon={<NoDataIcon className="size-3.5" />}
            heading={PANEL_HEADINGS[CURSOR_STATUS.BEFORE_HISTORY]}
            actions={
                isNil(startMs) ? undefined : (
                    <Button size={size} onClick={handleClick}>
                        Go to start of history
                    </Button>
                )
            }
        >
            <p>
                {isNil(startMs)
                    ? "Nothing this early is kept."
                    : `History starts at ${formatHelsinkiMoment(startMs)}. Nothing earlier is kept.`}
            </p>
        </Panel>
    );
};
