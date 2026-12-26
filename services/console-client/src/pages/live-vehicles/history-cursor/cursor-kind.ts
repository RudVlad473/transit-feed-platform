/** Which of the two the page shows: the live map, or a past moment. */
export const CURSOR_KIND = {
    LIVE: "live",
    PAST: "past",
} as const;

/** What the time cursor is set to. */
export type CursorTarget =
    { readonly kind: typeof CURSOR_KIND.LIVE } | { readonly kind: typeof CURSOR_KIND.PAST; readonly atMs: number };
