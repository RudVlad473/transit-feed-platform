// Short distances on the globe by the equirectangular approximation. It holds for the tens to
// hundreds of metres this page measures and moves things by, and does not hold near the poles.

/** Metres in one degree of latitude: the mean Earth radius of 6,371,008.8 m times pi over 180. */
const METRES_PER_DEGREE = 111195;

/** A point as a [longitude, latitude] pair in degrees. */
export type Point = readonly [number, number];

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The distance in metres between two points; the east part scales with the cosine of the mean latitude. */
export function metresBetween(a: Point, b: Point): number {
  const north = (b[1] - a[1]) * METRES_PER_DEGREE;
  const east = (b[0] - a[0]) * METRES_PER_DEGREE * Math.cos(radians((a[1] + b[1]) / 2));
  return Math.hypot(north, east);
}

/** The point `northMetres` north and `eastMetres` east of `from`, as [longitude, latitude]. */
export function moveByMetres(from: Point, northMetres: number, eastMetres: number): [number, number] {
  const latitude = from[1] + northMetres / METRES_PER_DEGREE;
  const longitude = from[0] + eastMetres / (METRES_PER_DEGREE * Math.cos(radians(from[1])));
  return [longitude, latitude];
}
