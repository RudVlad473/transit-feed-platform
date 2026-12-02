import { PolygonLayer } from "@deck.gl/layers";

import { GROUND } from "../config/ground";
import { VIEW } from "../config/view";

// The example's ground layer: its square has the view centre as its north-east corner.
type GroundPolygon = [number, number][];
const GROUND_POLYGONS: GroundPolygon[] = [
    [
        [VIEW.longitude, VIEW.latitude - GROUND.SIZE_DEGREES],
        [VIEW.longitude - GROUND.SIZE_DEGREES, VIEW.latitude - GROUND.SIZE_DEGREES],
        [VIEW.longitude - GROUND.SIZE_DEGREES, VIEW.latitude],
        [VIEW.longitude, VIEW.latitude],
    ],
];
const GROUND_FILL = [...GROUND.FILL_COLOUR] as [number, number, number, number];

const getGroundPolygon = (polygon: GroundPolygon): GroundPolygon => polygon;

export const createGroundLayer = () =>
    new PolygonLayer<GroundPolygon>({
        id: "ground",
        data: GROUND_POLYGONS,
        getPolygon: getGroundPolygon,
        stroked: false,
        getFillColor: GROUND_FILL,
    });
