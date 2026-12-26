import { useSyncExternalStore } from "react";

import shape from "../../../../tokens/shape.json";

/** The width from which the page takes the desktop's arrangement: the `wide:` variant's own. */
const getWideQuery = () => window.matchMedia(`(min-width: ${shape.breakpoint.wide.$value})`);

const subscribeToWidth = (onChange: () => void) => {
    const query = getWideQuery();
    query.addEventListener("change", onChange);
    return () => {
        query.removeEventListener("change", onChange);
    };
};

/**
 * Whether the page is in the desktop's arrangement. For what a class cannot do: a part that stands elsewhere, or a
 * primitive whose size is a prop. What only looks different takes `wide:` classes.
 */
export const useIsWide = (): boolean => useSyncExternalStore(subscribeToWidth, () => getWideQuery().matches);
