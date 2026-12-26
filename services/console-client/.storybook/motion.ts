declare module "vitest/browser" {
    // Only an interface can be added to another module's.
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation
    interface BrowserCommands {
        /** Defined in vite.config.ts, and run on the server's side, where the page can be asked. */
        setReducedMotion: (isAsked: boolean) => Promise<void>;
    }
}

/**
 * Asks the browser for reduced motion and returns what takes the asking back. The asking outlasts the story and its
 * file, so the caller takes it back itself. Only for a run under Vitest: the built Storybook has no driver.
 */
export const emulateReducedMotion = async (): Promise<() => Promise<void>> => {
    const { commands } = await import("vitest/browser");
    await commands.setReducedMotion(true);
    return () => commands.setReducedMotion(false);
};
