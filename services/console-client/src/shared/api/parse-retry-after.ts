/** The wait a `Retry-After` header of whole seconds names, or `defaultMs` without one. */
export const parseRetryAfterMs = (header: string | null, defaultMs: number): number => {
    const seconds = Number(header);
    return Number.isInteger(seconds) && seconds > 0 ? seconds * 1000 : defaultMs;
};
