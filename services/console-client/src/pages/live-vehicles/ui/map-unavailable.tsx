/** What stands in the map's place without WebGL 2. */
export const MapUnavailable = () => (
    // Centred in the map's region, so the Staleness banner near its top does not cover it.
    <p className="m-0 flex h-full items-center justify-center px-4 text-center">
        The map needs WebGL 2, which this browser does not offer or has turned off. The status line above still reports
        the data.
    </p>
);
