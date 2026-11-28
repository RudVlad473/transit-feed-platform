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

export type BasemapStyleState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly style: BasemapStyle }
  | { readonly status: "failed"; readonly reason: string };

/** The dark style for `styleUrl`: loading, then ready with the style or failed with the reason. */
export function useBasemapStyle(styleUrl: string): BasemapStyleState {
  const [state, setState] = useState<BasemapStyleState>({ status: "loading" });

  useEffect(() => {
    let current = true;
    void loadBasemapStyle(styleUrl).then((result) => {
      if (current) {
        setState(
          result.ok
            ? { status: "ready", style: result.style }
            : { status: "failed", reason: result.reason },
        );
      }
    });
    return () => {
      current = false;
    };
  }, [styleUrl]);

  return state;
}
