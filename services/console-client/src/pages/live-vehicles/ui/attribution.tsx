/*
 * DeckGL forces its Map child under the deck.gl canvas (z-index -1), so MapLibre's own attribution
 * control would be drawn but covered: its links could not be clicked. This is the same text and
 * links, expanded and never behind a button, in an element above the canvas. It is the terms of use
 * of OpenFreeMap's tiles (ADR 0011); a change of provider is a change of this text as well.
 * Above the deck.gl canvas (its wrapper is z-index 0), styled like MapLibre's own attribution.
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
