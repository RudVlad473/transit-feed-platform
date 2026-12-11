import { type Page } from "@playwright/test";

import { type Frame, type ServerTimeAnswer } from "./frame-contracts";

// What the browser received from console-server, taken before the client reads it.

const SERVER_TIME_PATH = "/api/v1/server-time";

/*
 * Returns the list that each push-stream frame is added to. The page's own network layer is the witness.
 * To be called before the page is loaded.
 */
export const recordStreamFrames = async (page: Page): Promise<Frame[]> => {
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    const frames: Frame[] = [];
    session.on("Network.eventSourceMessageReceived", (event) => {
        frames.push({ name: event.eventName, data: event.data });
    });
    return frames;
};

/** Returns the list that each server-time answer is added to. To be called before the page is loaded. */
export const recordServerTimeAnswers = (page: Page): Promise<ServerTimeAnswer>[] => {
    const answers: Promise<ServerTimeAnswer>[] = [];
    page.on("response", (response) => {
        if (new URL(response.url()).pathname === SERVER_TIME_PATH) {
            answers.push(response.text().then((text) => ({ status: response.status(), text })));
        }
    });
    return answers;
};
