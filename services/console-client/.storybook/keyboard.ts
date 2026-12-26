import { userEvent } from "storybook/test";

/**
 * Presses keys, in the syntax of user-event. Under Vitest they are the browser's own key presses, so
 * what a native control does with a key happens too. The built Storybook, which the image comparison
 * serves, has no driver and takes user-event's synthetic ones.
 */
export const pressKeys = async (keys: string): Promise<void> => {
    if (!("__vitest_browser__" in globalThis)) {
        await userEvent.keyboard(keys);
        return;
    }
    const { userEvent: driver } = await import("vitest/browser");
    await driver.keyboard(keys);
};
