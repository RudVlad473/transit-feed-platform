import { useDebugLineStore } from "./debug-line-store";

// deck.gl's line first, so the page text still has a line that starts with `fps`; the frame line second.
export const DebugReadout = () => {
    const metricsLine = useDebugLineStore((state) => state.metricsLine);
    const frameLine = useDebugLineStore((state) => state.frameLine);

    return (
        <p className="mt-2 bg-panel px-1.25 text-label/5 text-ink tabular-nums text-shadow-none">
            <span className="block">{metricsLine}</span>

            <span className="block">{frameLine}</span>
        </p>
    );
};
