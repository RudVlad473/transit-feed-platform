/**
 * Where the trails' playhead stands at `nowMs`, in the seconds of the trails' timeline: the newest
 * event time of the last snapshot, carried forward by the wall-clock time since that snapshot. The
 * trails therefore keep fading between the one-second snapshots, and they follow the data rather
 * than an assumed delay between a vehicle's clock and the page's.
 */
export function trailPlayhead(
  snapshot: { readonly newestEventSeconds: number | null; readonly takenAtMs: number },
  nowMs: number,
): number {
  if (snapshot.newestEventSeconds === null) {
    return 0;
  }
  return snapshot.newestEventSeconds + Math.max(0, nowMs - snapshot.takenAtMs) / 1000;
}
