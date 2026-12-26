import { userEvent } from "storybook/test";

/**
 * Clicks the middle of an element. Under Vitest it is the browser's own click, so the focus goes where the page sends
 * it; user-event's synthetic one moves the focus itself, past what the page's handlers prevent.
 */
export const clickPointer = async (element: Element): Promise<void> => {
    if (!("__vitest_browser__" in globalThis)) {
        await userEvent.click(element);
        return;
    }
    const { userEvent: driver } = await import("vitest/browser");
    await driver.click(element);
};
