/** console-server's `StreamEventNameEnum` holds the same strings and no check compares them. */
export const STREAM_EVENT_NAME = {
    VEHICLE_POSITION: "vehicle-position",
    VEHICLE_BACKLOG: "vehicle-backlog",
    VEHICLE_HALT: "vehicle-halt",
} as const;

export type StreamEventName = (typeof STREAM_EVENT_NAME)[keyof typeof STREAM_EVENT_NAME];
