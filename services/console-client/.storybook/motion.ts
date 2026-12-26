declare module "vitest/browser" {
    // Only an interface can be added to another module's.
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation
    interface BrowserCommands {
        /** Defined in vite.config.ts, and run on the server's side, where the page can be asked. */
        setReducedMotion: (isAsked: boolean) => Promise<void>;
    }
}

/**
 * Asks the browser for reduced motion and returns what takes the asking back. Only Vitest's browser can be asked: in
 * the built Storybook, which has no driver, this does nothing.
 */
export const emulateReducedMotion = async (): Promise<() => Promise<void>> => {
    if (!("__vitest_browser__" in globalThis)) {
        return () => Promise.resolve();
    }
    const { commands } = await import("vitest/browser");
    await commands.setReducedMotion(true);
    return () => commands.setReducedMotion(false);
};
