import { DEBUG_REQUESTED } from "./debug-flag";
import { formatMetrics, type MetricsSample } from "./format-metrics";

/**
 * The props that make DeckGL report its metrics line to `showLine`. Without the debug flag in the address this
 * is an empty object, so deck.gl gets neither prop and does no metrics work.
 */
export const createDeckMetricsProps = (showLine: (line: string) => void) =>
    DEBUG_REQUESTED
        ? {
              _onMetrics: (metrics: MetricsSample) => {
                  const line = formatMetrics(metrics);
                  console.info(line);
                  showLine(line);
              },
              deviceProps: { debugGPUTime: true },
          }
        : {};
