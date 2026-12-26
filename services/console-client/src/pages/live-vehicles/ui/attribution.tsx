/*
 * Our own attribution, because MapLibre's control would sit under the deck.gl canvas, unclickable.
 *
 * The text and links are the terms of use of HSL's open data (CC BY 4.0) and of OpenFreeMap's tiles
 * (ADR 0011): change them with the provider. Keep them expanded, never behind a button.
 */
const ATTRIBUTION_LINK = "underline hover:text-ink-strong";

/* eslint-disable react/jsx-newline -- Prettier removes the blank lines between the inline text and its `{" "}` spaces again, and the attribution test reads those spaces */
export const Attribution = () => (
    // Room under the last line for a link's focus ring, which the window's edge would cut.
    <p className="bg-glass px-2 py-1 text-right text-caption text-ink-soft wide:px-2.5">
        {/* A line for each notice on the phone, one line for both on the desktop. */}
        <span className="block wide:inline">
            Vehicle data{" "}
            <a className={ATTRIBUTION_LINK} href="https://www.hsl.fi/en/opendata" target="_blank" rel="noreferrer">
                © HSL 2026
            </a>
            ,{" "}
            <a
                className={ATTRIBUTION_LINK}
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
            >
                CC BY 4.0
            </a>
        </span>
        <span className="hidden wide:inline"> · </span>
        <span className="block wide:inline">
            <a className={ATTRIBUTION_LINK} href="https://openfreemap.org" target="_blank" rel="noreferrer">
                OpenFreeMap
            </a>{" "}
            <a className={ATTRIBUTION_LINK} href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
                © OpenMapTiles
            </a>{" "}
            Data from{" "}
            <a
                className={ATTRIBUTION_LINK}
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
            >
                OpenStreetMap
            </a>
        </span>
    </p>
);
/* eslint-enable react/jsx-newline */
