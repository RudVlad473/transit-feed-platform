package dev.transitfeed.console.adapter.outbound.stream.records;

/**
 * What a subscriber sends. The set is closed: the switch that turns an item into an SSE event
 * has no default label, so a further kind of item breaks the build.
 */
public sealed interface StreamItem
        permits PositionStreamItemRecord, HaltStreamItemRecord, BacklogStreamItemRecord, HeartbeatStreamItemRecord {}
