import { MOTION, TRAIL } from "../constants";
import { moveByMetres } from "../equirectangular";
import type { VehicleFix } from "../stream/vehicleStore";

/**
 * Where a vehicle is at `nowMs` by dead reckoning from its fix: its speed times the time since the
 * report, along its heading (clockwise from north), for at most MOTION.MAX_EXTRAPOLATION_MS. A fix
 * with no heading or speed, a speed of 0 or below, or a speed above TRAIL.MAX_SPEED_MS holds still:
 * the schema does not bound the speed, and one no vehicle here reaches is not extrapolated.
 */
export function reckonedPosition(fix: VehicleFix, nowMs: number): [number, number] {
  const { headingDegrees, speedMs } = fix;
  if (
    headingDegrees === null ||
    speedMs === null ||
    !Number.isFinite(speedMs) ||
    speedMs <= 0 ||
    speedMs > TRAIL.MAX_SPEED_MS
  ) {
    return [fix.longitude, fix.latitude];
  }
  const elapsedMs = Math.min(Math.max(0, nowMs - fix.receivedAtMs), MOTION.MAX_EXTRAPOLATION_MS);
  const metres = (speedMs * elapsedMs) / 1000;
  const heading = (headingDegrees * Math.PI) / 180;
  return moveByMetres(
    [fix.longitude, fix.latitude],
    metres * Math.cos(heading),
    metres * Math.sin(heading),
  );
}

/**
 * Where the dot is drawn at `nowMs`: the current fix's reckoned position, plus the offset between
 * where the previous fix's track had drawn the dot when the current report arrived and the current
 * report's own position, decaying with weight (1 - x) squared over MOTION.EASE_MS. The offset is
 * recomputed from the previous fix on demand; the previous blend's own residual is ignored, which
 * holds when reports are at least MOTION.EASE_MS apart.
 */
export function drawnPosition(
  current: VehicleFix,
  previous: VehicleFix | undefined,
  nowMs: number,
): [number, number] {
  const target = reckonedPosition(current, nowMs);
  if (previous === undefined) {
    return target;
  }
  const [previousLongitude, previousLatitude] = reckonedPosition(previous, current.receivedAtMs);
  const progress = Math.min(Math.max(0, (nowMs - current.receivedAtMs) / MOTION.EASE_MS), 1);
  const weight = (1 - progress) ** 2;
  return [
    target[0] + (previousLongitude - current.longitude) * weight,
    target[1] + (previousLatitude - current.latitude) * weight,
  ];
}
