package dev.transitfeed.console.model;

/** Whether a record was already on the topic when the consumer started, or arrived after. */
public enum Origin {
    HISTORY,
    LIVE
}
