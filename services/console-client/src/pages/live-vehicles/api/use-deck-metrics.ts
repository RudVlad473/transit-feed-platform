import { useMemo, useState } from "react";

import { DEBUG_REQUESTED } from "../lib/debug-flag";
import { formatMetrics, type MetricsSample } from "../lib/format-metrics";

/** deck.gl's last metrics line, and the props that make DeckGL report it. */
export const useDeckMetrics = () => {
    const [metricsLine, setMetricsLine] = useState("");
    // Without the debug flag in the address this is an empty object, so deck.gl gets neither prop and does no metrics work.
    const metricsProps = useMemo(
        () =>
            DEBUG_REQUESTED
                ? {
                      _onMetrics: (metrics: MetricsSample) => {
                          const line = formatMetrics(metrics);
                          console.info(line);
                          setMetricsLine(line);
                      },
                      deviceProps: { debugGPUTime: true },
                  }
                : {},
        [],
    );

    return { metricsLine, metricsProps };
};
