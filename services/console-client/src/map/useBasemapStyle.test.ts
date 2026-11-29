import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { STYLE_STATUS, loadBasemapStyle, useBasemapStyle } from "./useBasemapStyle";

// The real fetch reads a data: URL, so these cases need no network, no server and no stand-in.
function styleUrl(value: unknown): string {
  return `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;
}

describe("loadBasemapStyle", () => {
  it("ends in a reason, not a rejection, when a layer of the style is null", async () => {
    const url = styleUrl({ version: 8, sources: {}, layers: [null] });

    const result = await loadBasemapStyle(url);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain("could not be darkened");
  });
});

describe("useBasemapStyle", () => {
  it("ends in the failed state with the reason when the style has no layers", async () => {
    const url = styleUrl({ version: 8, sources: {}, layers: [] });

    const { result } = renderHook(() => useBasemapStyle(url));

    await waitFor(() => expect(result.current.status).toBe(STYLE_STATUS.FAILED));
    const state = result.current;
    expect(state.status === STYLE_STATUS.FAILED && state.reason).toContain(
      "map style has an empty layers array",
    );
  });
});
