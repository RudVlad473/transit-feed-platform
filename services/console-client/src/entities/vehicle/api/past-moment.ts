/** How a lookup names the past moment it asks for: the instant, or a Helsinki day and time the server resolves. */
export type PastMoment = { readonly atMs: number } | { readonly localTime: string };
