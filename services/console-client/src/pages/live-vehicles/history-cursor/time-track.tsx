import { Slider } from "@/shared/ui";

import type { CursorTarget } from "./cursor-kind";

export type TimeTrackProps = {
    readonly readNowMs: () => number;
    readonly draggedTarget: CursorTarget | null;
    readonly onDrag: (target: CursorTarget | null) => void;
};

export const TimeTrack = (_props: TimeTrackProps) => (
    <Slider label="Time cursor, last 7 days" getValueText={() => ""} value={0} />
);
