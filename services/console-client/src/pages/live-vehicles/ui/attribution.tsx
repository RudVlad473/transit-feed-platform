/*
 * Our own attribution, because MapLibre's control would sit under the deck.gl canvas, unclickable.
 *
 * The text and links are the terms of use of OpenFreeMap's tiles (ADR 0011) and of HSL's open data
 * (CC BY 4.0): change them with the provider. Keep them expanded, never behind a button.
 */
const ATTRIBUTION_LINK = "text-page-attribution-link";

/* eslint-disable react/jsx-newline -- Prettier removes the blank lines between the inline text and its `{" "}` spaces again, and the attribution test reads those spaces */
export const Attribution = () => (
    <p className="absolute right-0 bottom-0 z-1 m-0 bg-page-surface/75 px-1.25 font-page-attribution text-page-note/5">
        <a className={ATTRIBUTION_LINK} href="https://openfreemap.org" target="_blank" rel="noreferrer">
            OpenFreeMap
        </a>{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
            © OpenMapTiles
        </a>{" "}
        Data from{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
        </a>{" "}
        <a className={ATTRIBUTION_LINK} href="https://www.hsl.fi/en/hsl/open-data" target="_blank" rel="noreferrer">
            Vehicles © HSL 2026
        </a>
    </p>
);
/* eslint-enable react/jsx-newline */
