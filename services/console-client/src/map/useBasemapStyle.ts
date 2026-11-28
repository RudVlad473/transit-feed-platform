import { useEffect, useState } from "react";
import { type BasemapStyle, type BasemapStyleResult, darkenBasemapStyle, parseBasemapStyle } from "./darkBasemap";

/** Reads the style at `styleUrl` and darkens it. Never rejects: a failure is a reason. */
export async function loadBasemapStyle(styleUrl: string): Promise<BasemapStyleResult> {
  let body: unknown;
  try {
    // Covered by the same connect-src entry that covered MapLibre's own fetch of this URL, so the
    // Content-Security-Policy of console-server is unchanged. Default options: no credentials go to
    // a cross-origin host, and the page's Referrer-Policy: no-referrer applies.
    const response = await fetch(styleUrl);
    if (!response.ok) {
      return { ok: false, reason: `${styleUrl} answered HTTP ${response.status}` };
    }
    body = await response.json();
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      return { ok: false, reason: `${styleUrl} could not be read: ${error.message}` };
    }
    throw error;
  }
  const parsed = parseBasemapStyle(body);
  return parsed.ok ? { ok: true, style: darkenBasemapStyle(parsed.style) } : parsed;
}

/** Where the load of the style stands (a closed set, named once, ENGINEERING_PREFERENCES X-04). */
export const STYLE_STATUS = { LOADING: "loading", READY: "ready", FAILED: "failed" } as const;

export type BasemapStyleState =
  | { readonly status: typeof STYLE_STATUS.LOADING }
  | { readonly status: typeof STYLE_STATUS.READY; readonly style: BasemapStyle }
  | { readonly status: typeof STYLE_STATUS.FAILED; readonly reason: string };

/** The dark style for `styleUrl`: loading, then ready with the style or failed with the reason. */
export function useBasemapStyle(styleUrl: string): BasemapStyleState {
  const [state, setState] = useState<BasemapStyleState>({ status: STYLE_STATUS.LOADING });

  useEffect(() => {
    let current = true;
    void loadBasemapStyle(styleUrl).then((result) => {
      if (current) {
        setState(
          result.ok
            ? { status: STYLE_STATUS.READY, style: result.style }
            : { status: STYLE_STATUS.FAILED, reason: result.reason },
        );
      }
    });
    return () => {
      current = false;
    };
  }, [styleUrl]);

  return state;
}
