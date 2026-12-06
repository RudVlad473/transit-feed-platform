package dev.transitfeed.console.domain.enums;

/** Whether a record was already on the topic when the consumer started, or arrived after. */
public enum OriginEnum {
    HISTORY,
    LIVE
}
