package dev.transitfeed.console.adapter.outbound.stream.records;

/** A keep-alive comment frame; it carries nothing. */
public record HeartbeatStreamItemRecord() implements StreamItem {}
