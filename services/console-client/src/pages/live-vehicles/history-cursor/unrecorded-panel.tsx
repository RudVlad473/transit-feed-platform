import { isNil } from "es-toolkit";

import { Button, NoDataIcon, Panel } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { formatHelsinkiMoment, formatHelsinkiTime } from "./format-helsinki-time";
import { PANEL_HEADINGS } from "./panel-headings";

export type UnrecordedPanelProps = {
    /** The newest moment that can be asked for; null when the history holds none. */
    readonly sinceMs: number | null;
    readonly onGoTo: (atMs: number) => void;
};

/** Says that nothing has been recorded up to the moment, and leads to the newest data where there is any. */
export const UnrecordedPanel = ({ sinceMs, onGoTo }: UnrecordedPanelProps) => {
    const size = useIsWide() ? "regular" : "touch";

    return (
        <Panel
            look="history"
            eyebrow="No data recorded"
            icon={<NoDataIcon className="size-3.5" />}
            heading={PANEL_HEADINGS[CURSOR_STATUS.UNRECORDED]}
            actions={
                isNil(sinceMs) ? undefined : (
                    <Button
                        size={size}
                        onClick={() => {
                            onGoTo(sinceMs);
                        }}
                    >
                        {`Last data, ${formatHelsinkiTime(sinceMs)}`}
                    </Button>
                )
            }
        >
            <p>
                {isNil(sinceMs)
                    ? "Nothing that can be shown has been recorded. " +
                      "The map is empty for that reason, not because no vehicles were running."
                    : `Nothing has been recorded since ${formatHelsinkiMoment(sinceMs)}. ` +
                      "The map is empty because nothing was stored, not because no vehicles were running."}
            </p>
        </Panel>
    );
};
