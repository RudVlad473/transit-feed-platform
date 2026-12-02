/**
 * Whether the page address asks for the debug readout: `debug=1` exactly, or a `metrics` parameter with or
 * without a value, which is kept as an alias so the frame-baseline script keeps working.
 */
export const isDebugRequested = (search: string): boolean => {
    const params = new URLSearchParams(search);
    return params.get("debug") === "1" || params.has("metrics");
};

// `?debug=1` (or its alias `?metrics`) in the page address turns on the debug readout; read once per page load.
export const DEBUG_REQUESTED = isDebugRequested(window.location.search);
