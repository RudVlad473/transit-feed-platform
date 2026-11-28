import { describe, expect, it } from "vitest";
import { trailPlayhead } from "./trailPlayhead";

describe("trailPlayhead", () => {
  it("is the newest event time plus the seconds since the snapshot was taken", () => {
    expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 1000 }, 3500)).toBe(9.5);
  });

  it("is the newest event time at the moment the snapshot is taken", () => {
    expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 1000 }, 1000)).toBe(7);
  });

  it("is 0 before any vehicle has reported", () => {
    expect(trailPlayhead({ newestEventSeconds: null, takenAtMs: 0 }, 5000)).toBe(0);
  });

  it("does not run backwards when the clock reads earlier than the snapshot", () => {
    expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 5000 }, 4000)).toBe(7);
  });
});
