/** Whether the page holds any Position report to measure Staleness by. */
export const FEED_STATE = {
    NO_DATA: "no-data",
    REPORTING: "reporting",
} as const;

export type FeedState = (typeof FEED_STATE)[keyof typeof FEED_STATE];
