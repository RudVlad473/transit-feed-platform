/*
 * The controller of the flat map: a drag with the right button or a modifier key turns nothing, and neither does Shift
 * with an arrow. Two fingers turn nothing either way, which is deck.gl 9.4's default.
 */
export const FLAT_CONTROLLER = { dragRotate: false, keyboard: { rotateSpeedX: 0, rotateSpeedY: 0 } } as const;
