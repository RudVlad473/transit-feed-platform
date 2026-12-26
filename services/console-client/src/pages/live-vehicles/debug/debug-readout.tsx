// deck.gl's line first, so the page text still has a line that starts with `fps`; the frame line second.
export const DebugReadout = ({
    metricsLine,
    frameLine,
}: {
    readonly metricsLine: string;
    readonly frameLine: string;
}) => (
    <p className="absolute top-0 left-0 z-1 m-0 bg-page-surface/50 px-1.25 font-page-mono text-page-note/5 text-page-ink">
        <span className="block">{metricsLine}</span>

        <span className="block">{frameLine}</span>
    </p>
);
