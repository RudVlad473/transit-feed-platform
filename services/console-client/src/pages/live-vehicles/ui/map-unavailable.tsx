import { MapNotice } from "./map-notice";

/* eslint-disable react/jsx-newline -- Prettier removes the blank line between the two spans of one sentence again */
/** What stands in the map's place without WebGL 2. */
export const MapUnavailable = () => (
    <MapNotice hasTimeBelow={false}>
        <p>
            The map needs WebGL 2, which this browser does not offer or has turned off. The status{" "}
            <span className="hidden wide:inline">at the top left</span>
            <span className="wide:hidden">line above</span> still reports the data.
        </p>
    </MapNotice>
);
