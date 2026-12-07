package dev.transitfeed.console.adapter.in.web.records;

import com.fasterxml.jackson.annotation.JsonProperty;

/** The answer of contracts/server-time.schema.json. */
public record ServerTimeResponseRecord(@JsonProperty("server_time_ms") long serverTimeMs) {}
