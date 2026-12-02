import type { BacklogResult } from "./vehicle-backlog";

/** The kinds of a `BacklogResult`; the union is the source and tsc fails when this object differs from it. */
export const BACKLOG_KIND = {
    REPORTS: "reports",
    REJECTED: "rejected",
} as const satisfies { readonly [Kind in BacklogResult["kind"] as Uppercase<Kind>]: Kind };
