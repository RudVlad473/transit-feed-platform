import { readEndOffset, readKeys } from "../drivers/event-log";

/** Marks the end of the topic and returns a reading of the keys of the records written to it since, in log order. */
export const watchLoggedKeys = async (topic: string): Promise<() => Promise<string[]>> => {
    const start = await readEndOffset(topic);
    return async () => readKeys(start, await readEndOffset(topic), topic);
};
