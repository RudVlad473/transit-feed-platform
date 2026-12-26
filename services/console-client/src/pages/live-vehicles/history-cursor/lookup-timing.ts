export const LOOKUP_TIMING = {
    /*
     * How long a selection stands still before it is asked, so that a held key or a row of quick presses sends one
     * request at its end. A guess, above a keyboard's repeat interval of some 30 ms.
     */
    SETTLE_MS: 250,
} as const;
