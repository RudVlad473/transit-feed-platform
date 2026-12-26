import { Button, NoDataIcon, Panel } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { formatHelsinkiDay, formatHelsinkiMinute, formatHelsinkiTime } from "./format-helsinki-time";
import { PANEL_HEADINGS } from "./panel-headings";

export type GapPanelProps = {
    /** The last Ingest time before the gap. */
    readonly startMs: number;
    /** When data resumes. */
    readonly endMs: number;
    readonly onGoTo: (atMs: number) => void;
};

/** Says that nothing was recorded at the moment, and leads to the data on either side. */
export const GapPanel = ({ startMs, endMs, onGoTo }: GapPanelProps) => {
    const isWide = useIsWide();
    const size = isWide ? "regular" : "touch";
    const startDay = formatHelsinkiDay(startMs);
    const endDay = formatHelsinkiDay(endMs);
    // A gap over a midnight names both days.
    const end = startDay === endDay ? formatHelsinkiMinute(endMs) : `${endDay}, ${formatHelsinkiMinute(endMs)}`;
    const lost = `Nothing was stored from ${startDay}, ${formatHelsinkiMinute(startMs)} to ${end}.`;
    const lastData = `Last data, ${formatHelsinkiTime(startMs)}`;
    // The phone's half of the row has no room for the longer words.
    const resumes = `${isWide ? "Data resumes" : "Resumes"}, ${formatHelsinkiTime(endMs)}`;

    const handleLastDataClick = () => {
        onGoTo(startMs);
    };
    const handleResumesClick = () => {
        onGoTo(endMs);
    };

    return (
        <Panel
            look="history"
            eyebrow="No data recorded"
            icon={<NoDataIcon className="size-3.5" />}
            heading={PANEL_HEADINGS[CURSOR_STATUS.GAP]}
            actions={
                <>
                    <Button size={size} onClick={handleLastDataClick}>
                        {lastData}
                    </Button>

                    <Button size={size} onClick={handleResumesClick}>
                        {resumes}
                    </Button>
                </>
            }
        >
            <p>{`${lost} The map is empty because of the gap, not because no vehicles were running.`}</p>
        </Panel>
    );
};
