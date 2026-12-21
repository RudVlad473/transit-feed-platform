package dev.transitfeed.console.testsupport.records;

/**
 * One SSE frame: the last event, data and comment field it carried. As the SSE specification
 * says, an absent event is "message"; an absent data or comment field is the empty string.
 */
public record SseFrameRecord(String event, String data, String comment) {}
