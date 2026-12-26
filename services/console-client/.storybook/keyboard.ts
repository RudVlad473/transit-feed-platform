import { userEvent } from "storybook/test";

/**
 * Presses keys, in the syntax of user-event. Under Vitest they are the browser's own key presses, so
 * what a native control does with a key happens too. The built Storybook, which the image comparison
 * serves, has no driver and takes user-event's synthetic ones; `withoutDriver` stands in there where
 * synthetic keys do nothing, as in the parts of a time field.
 */
export const pressKeys = async (
    keys: string,
    withoutDriver: () => Promise<void> = async () => {
        await userEvent.keyboard(keys);
    },
): Promise<void> => {
    if (!("__vitest_browser__" in globalThis)) {
        await withoutDriver();
        return;
    }
    const { userEvent: driver } = await import("vitest/browser");
    await driver.keyboard(keys);
};
