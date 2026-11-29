/** Whether the page address asks for deck.gl's metrics: a `metrics` query parameter, with or without a value. */
export const isMetricsRequested = (search: string): boolean => new URLSearchParams(search).has("metrics");
