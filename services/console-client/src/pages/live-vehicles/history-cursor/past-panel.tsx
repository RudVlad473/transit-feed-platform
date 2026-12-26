export type PastPanelProps = {
    readonly readNowMs: () => number;
    /** A panel's button moved the cursor, and is gone with its panel. */
    readonly onMoved: () => void;
};

/** The panel of a moment without a picture. */
export const PastPanel = ({ readNowMs, onMoved }: PastPanelProps) => (
    <span data-stub={`${String(readNowMs())} ${onMoved.name}`} />
);
