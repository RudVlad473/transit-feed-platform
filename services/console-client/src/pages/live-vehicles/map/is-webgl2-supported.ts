import { isNil } from "es-toolkit";

type Canvas = { getContext: (contextId: "webgl2") => unknown };

/** Whether the browser gives a WebGL 2 context, without which neither deck.gl nor MapLibre can draw. */
export const isWebgl2Supported = (createCanvas: () => Canvas = () => document.createElement("canvas")): boolean =>
    !isNil(createCanvas().getContext("webgl2"));
