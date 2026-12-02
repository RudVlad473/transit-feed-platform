import { AmbientLight, LightingEffect, PointLight } from "@deck.gl/core";

import { LIGHTING } from "../config/lighting";
import { VIEW } from "../config/view";

// The trips example's lights, placed from the view centre as the example places them from its own.
const LIGHTS = new LightingEffect({
    ambientLight: new AmbientLight({
        color: [...LIGHTING.AMBIENT.COLOUR],
        intensity: LIGHTING.AMBIENT.INTENSITY,
    }),
    pointLight: new PointLight({
        color: [...LIGHTING.POINT.COLOUR],
        intensity: LIGHTING.POINT.INTENSITY,
        position: [
            VIEW.longitude + LIGHTING.POINT.LONGITUDE_OFFSET,
            VIEW.latitude + LIGHTING.POINT.LATITUDE_OFFSET,
            LIGHTING.POINT.HEIGHT_METRES,
        ],
    }),
});
export const LIGHTING_EFFECTS = [LIGHTS];
