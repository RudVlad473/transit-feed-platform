/*
 * Our own attribution, because MapLibre's control would sit under the deck.gl canvas, unclickable.
 *
 * The text and links are the terms of use of OpenFreeMap's tiles (ADR 0011): change them with the
 * provider. Keep them expanded, never behind a button.
 */
const ATTRIBUTION_LINK = "text-attribution-link";

/*
 * The inline text and its `{" "}` spaces cannot take the blank lines react/jsx-newline asks for:
 * Prettier removes them again, so the two would fight. The spaces are the text the attribution test reads.
 */
/* eslint-disable react/jsx-newline */
export const Attribution = () => (
    <p className="absolute right-0 bottom-0 z-1 m-0 bg-surface/50 px-1.25 font-attribution text-xs/5">
        <a className={ATTRIBUTION_LINK} href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
        </a>{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
            © OpenMapTiles
        </a>{" "}
        Data from{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
        </a>
    </p>
);
/* eslint-enable react/jsx-newline */
