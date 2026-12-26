import { CURSOR_STATUS } from "./cursor-status-kind";

/** The heading of each panel, which is also what a screen reader is told when the panel comes. */
export const PANEL_HEADINGS = {
    [CURSOR_STATUS.GAP]: "This moment falls in a gap in the recording",
    [CURSOR_STATUS.UNRECORDED]: "This moment is after the newest recording",
    [CURSOR_STATUS.BEFORE_HISTORY]: "This is before history begins",
    [CURSOR_STATUS.WAITING]: "The history is not answering yet",
} as const;
