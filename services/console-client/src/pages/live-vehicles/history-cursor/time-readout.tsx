import type { CursorTarget } from "./cursor-kind";

export type TimeReadoutProps = {
    readonly readNowMs: () => number;
    readonly draggedTarget: CursorTarget | null;
};

export const TimeReadout = (_props: TimeReadoutProps) => <p />;
