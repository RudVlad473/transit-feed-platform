package dev.transitfeed.console.adapter.out.stream.records;

/** A keep-alive comment frame; it carries nothing. */
public record HeartbeatStreamItemRecord() implements StreamItem {}
