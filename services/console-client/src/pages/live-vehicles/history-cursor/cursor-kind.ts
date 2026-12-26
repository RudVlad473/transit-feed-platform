export const CURSOR_KIND = {
    LIVE: "live",
    PAST: "past",
} as const;

export type CursorTarget =
    | { readonly kind: typeof CURSOR_KIND.LIVE }
    | { readonly kind: typeof CURSOR_KIND.PAST; readonly atMs: number }
    | {
          readonly kind: typeof CURSOR_KIND.PAST;
          /** A day and time as typed, Helsinki's, until the server's answer gives its instant. */
          readonly localTime: string;
          /** The last instant the cursor was at before it, or null when it came from live. */
          readonly fromAtMs: number | null;
      };
