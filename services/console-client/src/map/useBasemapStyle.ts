import { useEffect, useState } from "react";
import { type BasemapStyle, type BasemapStyleResult, darkenBasemapStyle, parseBasemapStyle } from "./darkBasemap";

/**
 * Reads the style at `styleUrl` and darkens it. A failed fetch, an HTTP error and a body that is
 * not JSON resolve with a reason that says the style could not be read; a rejected style, and a
 * style that cannot be darkened (its own reason), resolve with a reason too. It rejects only with an
 * error of a kind it does not expect, which the hook shows.
 */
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
  if (!parsed.ok) {
    return parsed;
  }
  // The darkening is a pure function of the fetched JSON, so a TypeError from it is a problem of
  // the style it was given; any other error is not expected and is rethrown.
  try {
    return { ok: true, style: darkenBasemapStyle(parsed.style) };
  } catch (error) {
    if (error instanceof TypeError) {
      return { ok: false, reason: `${styleUrl} could not be darkened: ${error.message}` };
    }
    throw error;
  }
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
    void loadBasemapStyle(styleUrl)
      .then((result) => {
        if (current) {
          setState(
            result.ok
              ? { status: STYLE_STATUS.READY, style: result.style }
              : { status: STYLE_STATUS.FAILED, reason: result.reason },
          );
        }
      })
      .catch((error: unknown) => {
        // An error the loader does not expect is shown as the alert and rethrown, so it is in the
        // console too (CONSTITUTION Section 3: a catch rethrows what it does not expect).
        if (current) {
          setState({
            status: STYLE_STATUS.FAILED,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
        throw error;
      });
    return () => {
      current = false;
    };
  }, [styleUrl]);

  return state;
}
