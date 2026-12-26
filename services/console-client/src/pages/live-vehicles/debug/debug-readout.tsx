import { useDebugLineStore } from "./debug-line-store";

// deck.gl's line first, so the page text still has a line that starts with `fps`; the frame line second.
export const DebugReadout = () => {
    const metricsLine = useDebugLineStore((state) => state.metricsLine);
    const frameLine = useDebugLineStore((state) => state.frameLine);

    return (
        <p className="mt-2 bg-page-surface/50 px-1.25 font-page-mono text-page-note/5 text-page-ink text-shadow-none">
            <span className="block">{metricsLine}</span>

            <span className="block">{frameLine}</span>
        </p>
    );
};
